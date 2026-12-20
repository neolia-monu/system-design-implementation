package com.systemdesign.ratelimiting.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;

public final class ExperimentModels {
    private ExperimentModels() {}

    public record BurstRequest(
            @Min(1) @Max(200) Integer count,
            String clientId
    ) {
        public int resolvedCount() {
            return count == null ? 15 : count;
        }
        public String resolvedClientId() {
            return (clientId == null || clientId.isBlank()) ? "burst-client" : clientId.trim();
        }
    }

    public record BurstResponse(
            Algorithm algorithm,
            String rateLimitKey,
            int total,
            int allowed,
            int rejected,
            int bypassed,
            double rejectionRate,
            double avgLatencyMs,
            double p95LatencyMs,
            List<BurstItem> results
    ) {}

    public record BurstItem(
            int index,
            boolean allowed,
            boolean bypassed,
            int statusCode,
            int remaining,
            long retryAfterMs,
            double latencyMs
    ) {}

    public record BoundaryAttackRequest(
            @Min(2) @Max(50) Integer limit,
            @Min(2) @Max(60) Integer windowSeconds
    ) {
        public int resolvedLimit() {
            return limit == null ? 5 : limit;
        }
        public int resolvedWindowSeconds() {
            return windowSeconds == null ? 10 : windowSeconds;
        }
    }

    public record BoundaryPoint(
            int index,
            String phase,
            long offsetFromBoundaryMs,
            boolean allowed,
            int remaining
    ) {}

    public record BoundaryAlgorithmResult(
            Algorithm algorithm,
            String displayName,
            int limit,
            int totalSent,
            int preBoundaryAllowed,
            int postBoundaryAllowed,
            int totalAllowed,
            int totalRejected,
            double spikeMultiplier,
            boolean vulnerable,
            List<BoundaryPoint> timeline
    ) {}

    public record BoundaryAttackResponse(
            int limit,
            int windowSeconds,
            long boundaryEpochMs,
            int totalRequestsSent,
            String summary,
            List<BoundaryAlgorithmResult> results
    ) {}

    public record CompareRequest(
            @Min(2) @Max(100) Integer burstCount,
            @Min(1) @Max(50) Integer limit,
            @Min(1) @Max(60) Integer windowSeconds
    ) {
        public int resolvedBurstCount() {
            return burstCount == null ? 20 : burstCount;
        }
        public int resolvedLimit() {
            return limit == null ? 8 : limit;
        }
        public int resolvedWindowSeconds() {
            return windowSeconds == null ? 10 : windowSeconds;
        }
    }

    public record CompareAlgorithmResult(
            Algorithm algorithm,
            String displayName,
            String redisDataType,
            String timeComplexity,
            String spaceComplexity,
            boolean boundarySafe,
            String burstHandling,
            int allowed,
            int rejected,
            double allowanceRate,
            double avgLatencyMs,
            double p95LatencyMs,
            List<Boolean> outcomeTimeline
    ) {}

    public record CompareResponse(
            int burstCount,
            int limit,
            int windowSeconds,
            double refillRatePerSecond,
            List<CompareAlgorithmResult> results
    ) {}
}
