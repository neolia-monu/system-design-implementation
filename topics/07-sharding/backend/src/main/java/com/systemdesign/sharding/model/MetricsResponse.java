package com.systemdesign.sharding.model;

import java.time.Instant;
import java.util.Map;

public record MetricsResponse(
        long totalWrites,
        long totalTargetedReads,
        long totalScatterGatherReads,
        long replicaReadsServed,
        long primaryReadsServed,
        long ryowStickyRedirects,
        long staleReadsDetected,
        long replicationsQueued,
        long replicationsCompleted,
        double avgWriteLatencyMs,
        double avgTargetedReadLatencyMs,
        double avgScatterGatherLatencyMs,
        Map<String, Long> writesByShard,
        Map<String, Long> readsByNode,
        Instant timestamp
) {
}
