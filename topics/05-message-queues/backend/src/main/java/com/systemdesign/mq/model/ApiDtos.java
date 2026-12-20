package com.systemdesign.mq.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ApiDtos {

    private ApiDtos() {
    }

    public record PublishRequest(
            String orderId,
            String payload,
            String idempotencyKey,
            Boolean poison
    ) {
    }

    public record PublishDuplicateRequest(
            @NotNull UUID messageId
    ) {
    }

    public record BurstRequest(
            @Min(1) @Max(200) int count,
            @Min(0) @Max(50) int poisonCount
    ) {
    }

    public record DlqReplayRequest(
            Boolean clearPoison
    ) {
    }

    public record ConfigUpdateRequest(
            RoutingMode routingMode,
            Boolean consumersPaused,
            @Min(0) @Max(10) Integer maxRetries,
            @Min(50) @Max(5000) Long retryBackoffMs,
            @Min(0) @Max(5000) Long consumerProcessingMs,
            @Min(0) @Max(100) Integer failureRatePercent,
            Boolean idempotencyEnabled
    ) {
    }

    public record HealthResponse(
            String status,
            String rabbitmq,
            String postgres,
            Instant timestamp
    ) {
    }

    public record MessageRecordDto(
            UUID id,
            String orderId,
            String idempotencyKey,
            RoutingMode routingMode,
            String exchangeName,
            String routingKey,
            String queueName,
            String consumerName,
            String payload,
            boolean poison,
            MessageStatus status,
            int attemptCount,
            int maxRetries,
            String lastError,
            Integer processingMs,
            boolean replayed,
            Instant createdAt,
            Instant updatedAt,
            Instant processedAt
    ) {
        public static MessageRecordDto from(MessageRecordEntity e) {
            return new MessageRecordDto(
                    e.getId(),
                    e.getOrderId(),
                    e.getIdempotencyKey(),
                    e.getRoutingMode(),
                    e.getExchangeName(),
                    e.getRoutingKey(),
                    e.getQueueName(),
                    e.getConsumerName(),
                    e.getPayload(),
                    e.isPoison(),
                    e.getStatus(),
                    e.getAttemptCount(),
                    e.getMaxRetries(),
                    e.getLastError(),
                    e.getProcessingMs(),
                    e.isReplayed(),
                    e.getCreatedAt(),
                    e.getUpdatedAt(),
                    e.getProcessedAt()
            );
        }
    }

    public record FanoutDeliveryDto(
            UUID id,
            UUID messageId,
            String orderId,
            String queueName,
            String consumerName,
            String payload,
            Instant createdAt
    ) {
        public static FanoutDeliveryDto from(FanoutDeliveryEntity e) {
            return new FanoutDeliveryDto(
                    e.getId(),
                    e.getMessageId(),
                    e.getOrderId(),
                    e.getQueueName(),
                    e.getConsumerName(),
                    e.getPayload(),
                    e.getCreatedAt()
            );
        }
    }

    public record DlqMessageDto(
            UUID messageId,
            String orderId,
            String idempotencyKey,
            String payload,
            boolean poison,
            int attemptCount,
            int maxRetries,
            String lastError,
            String reason,
            Instant publishedAt,
            String rawJson
    ) {
    }

    public record QueueDepthDto(
            String queueName,
            int messageCount,
            int consumerCount,
            String role
    ) {
    }

    public record QueueStatsResponse(
            int ordersQueueDepth,
            int auditQueueDepth,
            int analyticsQueueDepth,
            int dlqDepth,
            List<QueueDepthDto> queues,
            boolean consumersPaused,
            boolean brokerReachable,
            Instant timestamp
    ) {
    }

    public record DlqReplayResponse(
            int replayedCount,
            boolean clearPoison,
            List<String> orderIds
    ) {
    }

    public record DlqPurgeResponse(
            int purgedCount,
            Instant timestamp
    ) {
    }

    public record BurstResponse(
            int totalPublished,
            int poisonCount,
            RoutingMode routingMode,
            boolean consumersPaused,
            List<UUID> messageIds
    ) {
    }

    public record MetricsResponse(
            long published,
            long processed,
            long retried,
            long deadLettered,
            long deduplicated,
            long replayed,
            long duplicateProcessed,
            long fanoutAuditProcessed,
            long fanoutAnalyticsProcessed,
            double avgProcessingMs,
            Map<String, Long> consumerBreakdown,
            long totalIdempotencyKeys,
            Instant timestamp
    ) {
    }
}
