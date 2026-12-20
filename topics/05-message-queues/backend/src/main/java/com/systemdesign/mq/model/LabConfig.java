package com.systemdesign.mq.model;

public record LabConfig(
        RoutingMode routingMode,
        boolean consumersPaused,
        int maxRetries,
        long retryBackoffMs,
        long consumerProcessingMs,
        int failureRatePercent,
        boolean idempotencyEnabled
) {
    public static LabConfig defaults() {
        return new LabConfig(
                RoutingMode.COMPETING_CONSUMERS,
                false,
                3,
                400L,
                150L,
                0,
                true
        );
    }
}
