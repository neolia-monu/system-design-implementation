package com.systemdesign.sharding.model;

import java.util.List;
import java.util.Map;

public record ScatterGatherResponse(
        String regionFilter,
        int limit,
        int shardsQueried,
        int totalRowsScanned,
        int rowsReturned,
        double latencyMs,
        double estimatedTargetedLatencyMs,
        double slowestShardLatencyMs,
        Map<String, ShardQueryBreakdown> perShard,
        List<OrderRecord> orders,
        List<TraceStep> steps
) {
    public record ShardQueryBreakdown(
            int rowsScanned,
            int rowsMatched,
            double latencyMs,
            String status
    ) {
    }
}
