package com.systemdesign.sharding.model;

import java.time.Instant;
import java.util.List;

public record ShardsOverviewResponse(
        String strategy,
        long totalPrimaryRows,
        long replicaRowCount,
        int pendingReplicationCount,
        List<PendingLagItem> replicaLagItems,
        double skewRatio,
        double stdDev,
        boolean skewed,
        List<ShardStats> shards,
        ShardStats replica,
        List<QueryLogEntry> recentQueries,
        Instant timestamp
) {
    public record PendingLagItem(
            String orderId,
            long userId,
            String sourceShard,
            Instant enqueuedAt,
            Instant applyAt,
            long remainingMs
    ) {
    }
}
