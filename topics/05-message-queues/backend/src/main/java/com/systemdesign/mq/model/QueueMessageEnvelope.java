package com.systemdesign.mq.model;

import java.time.Instant;
import java.util.UUID;

public record QueueMessageEnvelope(
        UUID messageId,
        String orderId,
        String idempotencyKey,
        String payload,
        boolean poison,
        int attemptCount,
        int maxRetries,
        boolean replayed,
        RoutingMode routingMode,
        Instant publishedAt,
        String lastError
) {
    public QueueMessageEnvelope withRetry(int nextAttempt, String error) {
        return new QueueMessageEnvelope(
                messageId,
                orderId,
                idempotencyKey,
                payload,
                poison,
                nextAttempt,
                maxRetries,
                replayed,
                routingMode,
                publishedAt,
                error
        );
    }

    public QueueMessageEnvelope forReplay(boolean clearPoison, int configuredMaxRetries) {
        return new QueueMessageEnvelope(
                messageId,
                orderId,
                idempotencyKey,
                payload,
                clearPoison ? false : poison,
                0,
                configuredMaxRetries,
                true,
                RoutingMode.COMPETING_CONSUMERS,
                Instant.now(),
                null
        );
    }
}
