package com.systemdesign.sharding.model;

import java.util.List;

public record ShardStats(
        String shardId,
        int port,
        long rowCount,
        String status,
        double sharePercent,
        List<OrderRecord> sampleRows
) {
}
