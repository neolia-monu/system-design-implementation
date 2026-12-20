package com.systemdesign.mq.service;

import com.systemdesign.mq.config.RabbitTopologyConfig;
import com.systemdesign.mq.model.ApiDtos.BurstRequest;
import com.systemdesign.mq.model.ApiDtos.BurstResponse;
import com.systemdesign.mq.model.ApiDtos.MessageRecordDto;
import com.systemdesign.mq.model.ApiDtos.PublishRequest;
import com.systemdesign.mq.model.LabConfig;
import com.systemdesign.mq.model.MessageRecordEntity;
import com.systemdesign.mq.model.MessageStatus;
import com.systemdesign.mq.model.QueueMessageEnvelope;
import com.systemdesign.mq.model.RoutingMode;
import com.systemdesign.mq.repository.MessageRecordRepository;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class MessagePublisherService {

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final MessageRecordRepository messageRepository;
    private final LabConfigService configService;
    private final MetricsService metricsService;

    public MessagePublisherService(
            RabbitTemplate rabbitTemplate,
            ObjectMapper objectMapper,
            MessageRecordRepository messageRepository,
            LabConfigService configService,
            MetricsService metricsService
    ) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
        this.messageRepository = messageRepository;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    public MessageRecordDto publish(PublishRequest request) {
        LabConfig cfg = configService.getConfig();
        UUID messageId = UUID.randomUUID();
        String orderId = (request.orderId() == null || request.orderId().isBlank())
                ? "ORD-" + messageId.toString().substring(0, 8).toUpperCase()
                : request.orderId().trim();
        String idemKey = (request.idempotencyKey() == null || request.idempotencyKey().isBlank())
                ? "idem-" + UUID.randomUUID().toString().substring(0, 12)
                : request.idempotencyKey().trim();
        String payload = (request.payload() == null || request.payload().isBlank())
                ? "{\"item\":\"Cloud Credits\",\"qty\":1,\"amount\":99.0}"
                : request.payload().trim();
        boolean poison = Boolean.TRUE.equals(request.poison());

        RoutingMode mode = cfg.routingMode();
        String exchange = mode == RoutingMode.PUB_SUB_FANOUT
                ? RabbitTopologyConfig.FANOUT_EXCHANGE
                : RabbitTopologyConfig.DIRECT_EXCHANGE;
        String routingKey = mode == RoutingMode.PUB_SUB_FANOUT
                ? ""
                : RabbitTopologyConfig.ORDERS_ROUTING_KEY;
        String queueLabel = mode == RoutingMode.PUB_SUB_FANOUT
                ? RabbitTopologyConfig.AUDIT_QUEUE + "," + RabbitTopologyConfig.ANALYTICS_QUEUE
                : RabbitTopologyConfig.ORDERS_QUEUE;

        Instant now = Instant.now();
        MessageRecordEntity record = new MessageRecordEntity();
        record.setId(messageId);
        record.setOrderId(orderId);
        record.setIdempotencyKey(idemKey);
        record.setRoutingMode(mode);
        record.setExchangeName(exchange);
        record.setRoutingKey(routingKey.isEmpty() ? "fanout" : routingKey);
        record.setQueueName(queueLabel);
        record.setPayload(payload);
        record.setPoison(poison);
        record.setStatus(MessageStatus.QUEUED);
        record.setAttemptCount(0);
        record.setMaxRetries(cfg.maxRetries());
        record.setReplayed(false);
        record.setCreatedAt(now);
        record.setUpdatedAt(now);
        messageRepository.save(record);

        QueueMessageEnvelope envelope = new QueueMessageEnvelope(
                messageId,
                orderId,
                idemKey,
                payload,
                poison,
                0,
                cfg.maxRetries(),
                false,
                mode,
                now,
                null
        );

        sendEnvelope(exchange, routingKey, envelope);
        metricsService.recordPublished();
        return MessageRecordDto.from(record);
    }

    public MessageRecordDto publishDuplicate(UUID sourceMessageId) {
        MessageRecordEntity original = messageRepository.findById(sourceMessageId)
                .orElseThrow(() -> new IllegalArgumentException("Message not found: " + sourceMessageId));

        LabConfig cfg = configService.getConfig();
        UUID dupId = UUID.randomUUID();
        Instant now = Instant.now();

        MessageRecordEntity dup = new MessageRecordEntity();
        dup.setId(dupId);
        dup.setOrderId(original.getOrderId());
        dup.setIdempotencyKey(original.getIdempotencyKey());
        dup.setRoutingMode(RoutingMode.COMPETING_CONSUMERS);
        dup.setExchangeName(RabbitTopologyConfig.DIRECT_EXCHANGE);
        dup.setRoutingKey(RabbitTopologyConfig.ORDERS_ROUTING_KEY);
        dup.setQueueName(RabbitTopologyConfig.ORDERS_QUEUE);
        dup.setPayload(original.getPayload());
        dup.setPoison(false);
        dup.setStatus(MessageStatus.QUEUED);
        dup.setAttemptCount(0);
        dup.setMaxRetries(cfg.maxRetries());
        dup.setReplayed(false);
        dup.setCreatedAt(now);
        dup.setUpdatedAt(now);
        messageRepository.save(dup);

        QueueMessageEnvelope envelope = new QueueMessageEnvelope(
                dupId,
                dup.getOrderId(),
                dup.getIdempotencyKey(),
                dup.getPayload(),
                false,
                0,
                cfg.maxRetries(),
                false,
                RoutingMode.COMPETING_CONSUMERS,
                now,
                null
        );

        sendEnvelope(RabbitTopologyConfig.DIRECT_EXCHANGE, RabbitTopologyConfig.ORDERS_ROUTING_KEY, envelope);
        metricsService.recordPublished();
        return MessageRecordDto.from(dup);
    }

    public BurstResponse sendBurst(BurstRequest request) {
        int total = Math.max(1, Math.min(200, request.count()));
        int poisonCount = Math.max(0, Math.min(total, request.poisonCount()));
        List<UUID> ids = new ArrayList<>(total);

        for (int i = 0; i < total; i++) {
            boolean isPoison = i < poisonCount;
            String tag = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            String orderId = (isPoison ? "POISON-" : "BURST-") + tag;
            String payload = isPoison
                    ? "{\"item\":\"Malformed SKU\",\"errorHint\":\"poison\"}"
                    : "{\"item\":\"Compute Node\",\"batchIndex\":" + (i + 1) + ",\"amount\":" + (50 + (i % 7) * 25) + "}";
            MessageRecordDto dto = publish(new PublishRequest(orderId, payload, null, isPoison));
            ids.add(dto.id());
        }

        LabConfig cfg = configService.getConfig();
        return new BurstResponse(total, poisonCount, cfg.routingMode(), cfg.consumersPaused(), ids);
    }

    public void sendEnvelope(String exchange, String routingKey, QueueMessageEnvelope envelope) {
        byte[] body = objectMapper.writeValueAsString(envelope).getBytes(StandardCharsets.UTF_8);
        Message amqpMessage = MessageBuilder.withBody(body)
                .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                .setMessageId(envelope.messageId().toString())
                .setHeader("x-order-id", envelope.orderId())
                .setHeader("x-attempt-count", envelope.attemptCount())
                .setHeader("x-poison", envelope.poison())
                .build();
        rabbitTemplate.send(exchange, routingKey, amqpMessage);
    }
}
