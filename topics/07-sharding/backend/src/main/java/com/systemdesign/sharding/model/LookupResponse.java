package com.systemdesign.sharding.model;

import java.util.List;

public record LookupResponse(
        String orderId,
        Long userId,
        String region,
        String strategy,
        String expectedPrimaryShard,
        String servedBy,
        boolean readFromReplicaConfigured,
        boolean readYourWritesSticky,
        boolean staleReadDetected,
        double latencyMs,
        OrderRecord order,
        List<TraceStep> steps
) {
}
