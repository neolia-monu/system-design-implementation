package com.systemdesign.caching.dto;

import java.time.Instant;
import java.util.List;

public record MetricsResponse(
        AppMetrics app,
        RedisMetrics redis,
        List<LatencyPoint> latencySeries,
        List<CommandLogEntry> commandLog
) {
    public record AppMetrics(
            long hits,
            long misses,
            long nullHits,
            long bypasses,
            double hitRatioPercent,
            long writes,
            long evictions,
            double avgHitLatencyMs,
            double avgMissLatencyMs,
            long totalDbQueries,
            long totalRedisOps,
            long pendingWriteBehindCount,
            long dbQueriesSaved
    ) {
    }

    public record RedisMetrics(
            boolean connected,
            String usedMemoryHuman,
            long usedMemoryBytes,
            long maxMemoryBytes,
            String maxMemoryPolicy,
            long connectedClients,
            long totalKeys,
            long keyspaceHits,
            long keyspaceMisses,
            long evictedKeys,
            long expiredKeys,
            long uptimeSeconds
    ) {
    }

    public record LatencyPoint(
            long seq,
            Instant timestamp,
            String operation,
            String cacheStatus,
            double latencyMs
    ) {
    }

    public record CommandLogEntry(
            long id,
            Instant timestamp,
            String source,
            String command,
            String result,
            double latencyMs
    ) {
    }
}
