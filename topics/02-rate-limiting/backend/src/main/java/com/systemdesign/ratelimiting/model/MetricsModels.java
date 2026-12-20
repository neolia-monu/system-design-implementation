package com.systemdesign.ratelimiting.model;

import java.util.List;
import java.util.Map;

public final class MetricsModels {
    private MetricsModels() {}

    public record AlgorithmStat(
            long allowed,
            long rejected,
            long bypassed,
            double avgLatencyMs
    ) {}

    public record LatencyPoint(
            long seq,
            String timestamp,
            Algorithm algorithm,
            double latencyMs,
            boolean allowed,
            boolean bypassed
    ) {}

    public record CommandLogEntry(
            long seq,
            String timestamp,
            String command,
            String key,
            String result,
            double durationMs
    ) {}

    public record TimelineBucket(
            String label,
            long allowed,
            long rejected,
            long bypassed
    ) {}

    public record MetricsResponse(
            long totalRequests,
            long allowed,
            long rejected,
            long bypassed,
            double rejectionRate,
            double avgLatencyMs,
            Map<Algorithm, AlgorithmStat> perAlgorithmStats,
            List<LatencyPoint> latencySeries,
            List<CommandLogEntry> commandLog,
            List<TimelineBucket> timeline
    ) {}
}
