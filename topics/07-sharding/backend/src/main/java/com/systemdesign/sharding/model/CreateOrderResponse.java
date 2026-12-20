package com.systemdesign.sharding.model;

import java.util.List;

public record CreateOrderResponse(
        OrderRecord order,
        String strategy,
        String targetShard,
        String routingReason,
        boolean replicationQueued,
        int replicationLagMs,
        int pendingReplicationCount,
        double latencyMs,
        List<TraceStep> steps
) {
}
