package com.systemdesign.mq.service;

import com.rabbitmq.client.Channel;
import com.systemdesign.mq.config.RabbitTopologyConfig;
import com.systemdesign.mq.model.FanoutDeliveryEntity;
import com.systemdesign.mq.model.LabConfig;
import com.systemdesign.mq.model.MessageRecordEntity;
import com.systemdesign.mq.model.MessageStatus;
import com.systemdesign.mq.model.QueueMessageEnvelope;
import com.systemdesign.mq.repository.FanoutDeliveryRepository;
import com.systemdesign.mq.repository.MessageRecordRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@Component
public class OrderConsumerListener {

    private static final Logger log = LoggerFactory.getLogger(OrderConsumerListener.class);

    private final ObjectMapper objectMapper;
    private final MessageRecordRepository messageRepository;
    private final FanoutDeliveryRepository fanoutRepository;
    private final IdempotencyGuard idempotencyGuard;
    private final RetryPolicyService retryPolicy;
    private final LabConfigService configService;
    private final MetricsService metricsService;
    private final MessagePublisherService publisherService;

    public OrderConsumerListener(
            ObjectMapper objectMapper,
            MessageRecordRepository messageRepository,
            FanoutDeliveryRepository fanoutRepository,
            IdempotencyGuard idempotencyGuard,
            RetryPolicyService retryPolicy,
            LabConfigService configService,
            MetricsService metricsService,
            MessagePublisherService publisherService
    ) {
        this.objectMapper = objectMapper;
        this.messageRepository = messageRepository;
        this.fanoutRepository = fanoutRepository;
        this.idempotencyGuard = idempotencyGuard;
        this.retryPolicy = retryPolicy;
        this.configService = configService;
        this.metricsService = metricsService;
        this.publisherService = publisherService;
    }

    @RabbitListener(
            id = RabbitTopologyConfig.ORDERS_LISTENER_ID,
            queues = RabbitTopologyConfig.ORDERS_QUEUE,
            containerFactory = "manualAckContainerFactory"
    )
    public void onOrderMessage(Message rawMessage, Channel channel) throws IOException {
        long deliveryTag = rawMessage.getMessageProperties().getDeliveryTag();
        String consumerTag = rawMessage.getMessageProperties().getConsumerTag();
        String workerName = "worker-" + (consumerTag != null && consumerTag.length() >= 4
                ? consumerTag.substring(consumerTag.length() - 4)
                : Thread.currentThread().getName());

        QueueMessageEnvelope envelope;
        try {
            String json = new String(rawMessage.getBody(), StandardCharsets.UTF_8);
            envelope = objectMapper.readValue(json, QueueMessageEnvelope.class);
        } catch (Exception ex) {
            log.error("Unparseable message body sent to DLQ: {}", ex.getMessage());
            metricsService.recordDeadLettered();
            channel.basicNack(deliveryTag, false, false);
            return;
        }

        long startNanos = System.nanoTime();
        LabConfig cfg = configService.getConfig();
        MessageRecordEntity record = messageRepository.findById(envelope.messageId()).orElse(null);

        if (record != null) {
            record.setStatus(MessageStatus.PROCESSING);
            record.setConsumerName(workerName);
            record.setAttemptCount(envelope.attemptCount() + 1);
            record.setUpdatedAt(Instant.now());
            messageRepository.save(record);
        }

        sleepSafely(cfg.consumerProcessingMs());

        int failureRate = cfg.failureRatePercent();
        boolean randomFailure = !envelope.poison()
                && failureRate > 0
                && ThreadLocalRandom.current().nextInt(100) < failureRate;

        int maxRetries = Math.max(1, cfg.maxRetries() > 0 ? cfg.maxRetries() : envelope.maxRetries());
        RetryPolicyService.Decision decision = retryPolicy.decide(
                envelope.attemptCount(),
                maxRetries,
                envelope.poison(),
                randomFailure,
                cfg.retryBackoffMs()
        );

        if (decision.action() == RetryPolicyService.Action.DEAD_LETTER) {
            if (record != null) {
                record.setStatus(MessageStatus.DEAD_LETTERED);
                record.setAttemptCount(decision.nextAttempt());
                record.setMaxRetries(maxRetries);
                record.setLastError(decision.reason());
                record.setUpdatedAt(Instant.now());
                messageRepository.save(record);
            }
            metricsService.recordDeadLettered();
            log.warn("Dead-lettering order {} after {} attempts", envelope.orderId(), decision.nextAttempt());
            channel.basicNack(deliveryTag, false, false);
            return;
        }

        if (decision.action() == RetryPolicyService.Action.RETRY) {
            if (record != null) {
                record.setStatus(MessageStatus.RETRYING);
                record.setAttemptCount(decision.nextAttempt());
                record.setMaxRetries(maxRetries);
                record.setLastError(decision.reason() + " (backoff " + decision.backoffMs() + "ms)");
                record.setUpdatedAt(Instant.now());
                messageRepository.save(record);
            }
            metricsService.recordRetried();
            sleepSafely(Math.min(decision.backoffMs(), 1500L));
            publisherService.sendEnvelope(
                    RabbitTopologyConfig.DIRECT_EXCHANGE,
                    RabbitTopologyConfig.ORDERS_ROUTING_KEY,
                    envelope.withRetry(decision.nextAttempt(), decision.reason())
            );
            channel.basicAck(deliveryTag, false);
            return;
        }

        IdempotencyGuard.ClaimResult claim = idempotencyGuard.checkAndClaim(
                envelope.idempotencyKey(),
                envelope.orderId(),
                envelope.messageId(),
                workerName,
                cfg.idempotencyEnabled()
        );

        long elapsedMs = Math.max(1L, (System.nanoTime() - startNanos) / 1_000_000L);
        if (claim == IdempotencyGuard.ClaimResult.DUPLICATE_BLOCKED) {
            if (record != null) {
                record.setStatus(MessageStatus.DEDUPLICATED);
                record.setAttemptCount(envelope.attemptCount() + 1);
                record.setProcessingMs((int) elapsedMs);
                record.setLastError("Duplicate idempotencyKey blocked by Postgres ledger");
                record.setProcessedAt(Instant.now());
                record.setUpdatedAt(Instant.now());
                messageRepository.save(record);
            }
            metricsService.recordDeduplicated();
            channel.basicAck(deliveryTag, false);
            return;
        }

        boolean dupAllowed = (claim == IdempotencyGuard.ClaimResult.DUPLICATE_ALLOWED);
        if (record != null) {
            record.setStatus(MessageStatus.PROCESSED);
            record.setAttemptCount(envelope.attemptCount() + 1);
            record.setProcessingMs((int) elapsedMs);
            record.setLastError(dupAllowed ? "WARNING: Processed duplicate (idempotency OFF)" : null);
            record.setProcessedAt(Instant.now());
            record.setUpdatedAt(Instant.now());
            messageRepository.save(record);
        }
        metricsService.recordProcessed(workerName, elapsedMs, dupAllowed);
        channel.basicAck(deliveryTag, false);
    }

    @RabbitListener(
            id = RabbitTopologyConfig.AUDIT_LISTENER_ID,
            queues = RabbitTopologyConfig.AUDIT_QUEUE,
            containerFactory = "fanoutContainerFactory"
    )
    public void onAuditFanout(Message rawMessage, Channel channel) throws IOException {
        handleFanout(rawMessage, channel, RabbitTopologyConfig.AUDIT_QUEUE, "audit-subscriber", true);
    }

    @RabbitListener(
            id = RabbitTopologyConfig.ANALYTICS_LISTENER_ID,
            queues = RabbitTopologyConfig.ANALYTICS_QUEUE,
            containerFactory = "fanoutContainerFactory"
    )
    public void onAnalyticsFanout(Message rawMessage, Channel channel) throws IOException {
        handleFanout(rawMessage, channel, RabbitTopologyConfig.ANALYTICS_QUEUE, "analytics-subscriber", false);
    }

    private void handleFanout(Message rawMessage, Channel channel, String queueName, String consumerName, boolean isAudit) throws IOException {
        long deliveryTag = rawMessage.getMessageProperties().getDeliveryTag();
        try {
            String json = new String(rawMessage.getBody(), StandardCharsets.UTF_8);
            QueueMessageEnvelope env = objectMapper.readValue(json, QueueMessageEnvelope.class);
            sleepSafely(Math.min(configService.getConfig().consumerProcessingMs(), 400L));

            fanoutRepository.save(new FanoutDeliveryEntity(
                    UUID.randomUUID(),
                    env.messageId(),
                    env.orderId(),
                    queueName,
                    consumerName,
                    env.payload(),
                    Instant.now()
            ));

            if (isAudit) {
                metricsService.recordFanoutAuditProcessed();
            } else {
                metricsService.recordFanoutAnalyticsProcessed();
            }

            messageRepository.findById(env.messageId()).ifPresent(record -> {
                if (record.getStatus() == MessageStatus.QUEUED) {
                    record.setStatus(MessageStatus.PROCESSED);
                    record.setConsumerName("fanout(audit+analytics)");
                    record.setAttemptCount(1);
                    record.setProcessedAt(Instant.now());
                    record.setUpdatedAt(Instant.now());
                    messageRepository.save(record);
                }
            });
            channel.basicAck(deliveryTag, false);
        } catch (Exception ex) {
            log.warn("Fanout listener {} failed: {}", consumerName, ex.getMessage());
            channel.basicAck(deliveryTag, false);
        }
    }

    private void sleepSafely(long ms) {
        if (ms <= 0L) {
            return;
        }
        try {
            Thread.sleep(ms);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
    }
}
