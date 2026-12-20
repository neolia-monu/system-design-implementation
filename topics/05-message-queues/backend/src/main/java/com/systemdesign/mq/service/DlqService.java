package com.systemdesign.mq.service;

import com.rabbitmq.client.GetResponse;
import com.systemdesign.mq.config.RabbitTopologyConfig;
import com.systemdesign.mq.model.ApiDtos.DlqMessageDto;
import com.systemdesign.mq.model.ApiDtos.DlqPurgeResponse;
import com.systemdesign.mq.model.ApiDtos.DlqReplayResponse;
import com.systemdesign.mq.model.ApiDtos.QueueDepthDto;
import com.systemdesign.mq.model.ApiDtos.QueueStatsResponse;
import com.systemdesign.mq.model.MessageStatus;
import com.systemdesign.mq.model.QueueMessageEnvelope;
import com.systemdesign.mq.repository.MessageRecordRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.core.QueueInformation;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class DlqService {

    private static final Logger log = LoggerFactory.getLogger(DlqService.class);
    private static final int MAX_PEEK = 50;

    private final RabbitTemplate rabbitTemplate;
    private final AmqpAdmin amqpAdmin;
    private final ObjectMapper objectMapper;
    private final MessageRecordRepository messageRepository;
    private final MessagePublisherService publisherService;
    private final LabConfigService configService;
    private final MetricsService metricsService;

    public DlqService(
            RabbitTemplate rabbitTemplate,
            AmqpAdmin amqpAdmin,
            ObjectMapper objectMapper,
            MessageRecordRepository messageRepository,
            MessagePublisherService publisherService,
            LabConfigService configService,
            MetricsService metricsService
    ) {
        this.rabbitTemplate = rabbitTemplate;
        this.amqpAdmin = amqpAdmin;
        this.objectMapper = objectMapper;
        this.messageRepository = messageRepository;
        this.publisherService = publisherService;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    public List<DlqMessageDto> inspectDlq() {
        List<DlqMessageDto> results = new ArrayList<>();
        try {
            rabbitTemplate.execute(channel -> {
                List<Long> tagsToRequeue = new ArrayList<>();
                try {
                    for (int i = 0; i < MAX_PEEK; i++) {
                        GetResponse resp = channel.basicGet(RabbitTopologyConfig.DLQ_QUEUE, false);
                        if (resp == null) {
                            break;
                        }
                        tagsToRequeue.add(resp.getEnvelope().getDeliveryTag());
                        results.add(parseDlqItem(resp));
                    }
                } finally {
                    for (int i = tagsToRequeue.size() - 1; i >= 0; i--) {
                        channel.basicNack(tagsToRequeue.get(i), false, true);
                    }
                }
                return null;
            });
        } catch (Exception ex) {
            log.warn("Unable to inspect DLQ: {}", ex.getMessage());
        }
        return results;
    }

    public DlqReplayResponse replayAll(boolean clearPoison) {
        int configuredRetries = Math.max(1, configService.getConfig().maxRetries());
        List<String> replayedOrderIds = new ArrayList<>();

        rabbitTemplate.execute(channel -> {
            while (replayedOrderIds.size() < 200) {
                GetResponse resp = channel.basicGet(RabbitTopologyConfig.DLQ_QUEUE, false);
                if (resp == null) {
                    break;
                }
                long tag = resp.getEnvelope().getDeliveryTag();
                String raw = new String(resp.getBody(), StandardCharsets.UTF_8);
                try {
                    QueueMessageEnvelope original = objectMapper.readValue(raw, QueueMessageEnvelope.class);
                    QueueMessageEnvelope replayed = original.forReplay(clearPoison, configuredRetries);
                    publisherService.sendEnvelope(
                            RabbitTopologyConfig.DIRECT_EXCHANGE,
                            RabbitTopologyConfig.ORDERS_ROUTING_KEY,
                            replayed
                    );
                    messageRepository.findById(original.messageId()).ifPresent(entity -> {
                        entity.setStatus(MessageStatus.REPLAYED);
                        entity.setPoison(replayed.poison());
                        entity.setAttemptCount(0);
                        entity.setReplayed(true);
                        entity.setLastError(clearPoison ? "Replayed from DLQ (poison cleared)" : "Replayed from DLQ");
                        entity.setUpdatedAt(Instant.now());
                        messageRepository.save(entity);
                    });
                    channel.basicAck(tag, false);
                    replayedOrderIds.add(original.orderId());
                } catch (Exception ex) {
                    log.warn("Failed to replay DLQ delivery {}: {}", tag, ex.getMessage());
                    channel.basicNack(tag, false, true);
                    break;
                }
            }
            return null;
        });

        metricsService.recordReplayed(replayedOrderIds.size());
        return new DlqReplayResponse(replayedOrderIds.size(), clearPoison, replayedOrderIds);
    }

    public DlqPurgeResponse purgeDlq() {
        int purged = amqpAdmin.purgeQueue(RabbitTopologyConfig.DLQ_QUEUE);
        return new DlqPurgeResponse(Math.max(0, purged), Instant.now());
    }

    public QueueStatsResponse getQueueStats() {
        boolean reachable = true;
        int ordersDepth = 0;
        int auditDepth = 0;
        int analyticsDepth = 0;
        int dlqDepth = 0;
        List<QueueDepthDto> rows = new ArrayList<>();

        try {
            QueueDepthDto orders = readQueue(RabbitTopologyConfig.ORDERS_QUEUE, "Competing consumers work queue");
            QueueDepthDto audit = readQueue(RabbitTopologyConfig.AUDIT_QUEUE, "Fanout subscriber (audit log)");
            QueueDepthDto analytics = readQueue(RabbitTopologyConfig.ANALYTICS_QUEUE, "Fanout subscriber (analytics)");
            QueueDepthDto dlq = readQueue(RabbitTopologyConfig.DLQ_QUEUE, "Dead letter queue (via orders.dlx)");

            ordersDepth = orders.messageCount();
            auditDepth = audit.messageCount();
            analyticsDepth = analytics.messageCount();
            dlqDepth = dlq.messageCount();
            rows.add(orders);
            rows.add(audit);
            rows.add(analytics);
            rows.add(dlq);
        } catch (Exception ex) {
            reachable = false;
            log.warn("RabbitMQ queue stats unavailable: {}", ex.getMessage());
        }

        return new QueueStatsResponse(
                ordersDepth,
                auditDepth,
                analyticsDepth,
                dlqDepth,
                rows,
                configService.getConfig().consumersPaused(),
                reachable,
                Instant.now()
        );
    }

    private QueueDepthDto readQueue(String name, String role) {
        QueueInformation info = amqpAdmin.getQueueInfo(name);
        if (info == null) {
            return new QueueDepthDto(name, 0, 0, role);
        }
        return new QueueDepthDto(name, Math.toIntExact(info.getMessageCount()), info.getConsumerCount(), role);
    }

    private DlqMessageDto parseDlqItem(GetResponse resp) {
        String raw = new String(resp.getBody(), StandardCharsets.UTF_8);
        String reason = "rejected";
        Map<String, Object> headers = resp.getProps() != null ? resp.getProps().getHeaders() : null;
        if (headers != null && headers.get("x-first-death-reason") != null) {
            reason = String.valueOf(headers.get("x-first-death-reason"));
        }
        try {
            QueueMessageEnvelope env = objectMapper.readValue(raw, QueueMessageEnvelope.class);
            return new DlqMessageDto(
                    env.messageId(),
                    env.orderId(),
                    env.idempotencyKey(),
                    env.payload(),
                    env.poison(),
                    env.attemptCount(),
                    env.maxRetries(),
                    env.lastError(),
                    reason,
                    env.publishedAt(),
                    raw
            );
        } catch (Exception ex) {
            return new DlqMessageDto(
                    UUID.randomUUID(),
                    "UNKNOWN",
                    "unknown",
                    raw,
                    true,
                    0,
                    0,
                    "Malformed JSON payload",
                    reason,
                    Instant.now(),
                    raw
            );
        }
    }
}
