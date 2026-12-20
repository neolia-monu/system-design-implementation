package com.systemdesign.consistenthashing.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class ApiModels {

    private ApiModels() {
    }

    public record ShardHealth(
            String id,
            String label,
            String host,
            int port,
            boolean up,
            boolean activeOnRing,
            long keyCount,
            double latencyMs,
            String error
    ) {
    }

    public record HealthResponse(
            String status,
            int shardsUp,
            int totalShards,
            Map<String, ShardHealth> shards,
            Instant timestamp
    ) {
    }

    public record ConfigUpdateResponse(
            LabConfig config,
            int keysMigrated,
            String note
    ) {
    }

    public record PutKeyRequest(
            @NotBlank String key,
            @NotNull String value
    ) {
    }

    public record PutKeyResponse(
            boolean stored,
            int replicasWritten,
            RingLookupTrace trace
    ) {
    }

    public record GetKeyResponse(
            boolean found,
            RingLookupTrace trace
    ) {
    }

    public record ShardSummary(
            String id,
            String label,
            String host,
            int port,
            String color,
            boolean up,
            boolean active,
            int virtualNodeCount,
            long keyCount,
            double keySharePercent,
            List<String> sampleKeys
    ) {
    }

    public record SampleKeyPosition(
            String key,
            long hashValue,
            double angleDegrees,
            String shardId,
            String virtualNodeLabel
    ) {
    }

    public record RingStateResponse(
            LabConfig config,
            long ringSize,
            List<String> activeNodes,
            List<String> inactiveNodes,
            List<ShardSummary> shards,
            List<VirtualNode> virtualNodes,
            long totalKeys,
            double meanKeysPerShard,
            double stdDev,
            double skewRatio,
            double coefficientOfVariationPercent,
            List<SampleKeyPosition> sampleKeyPositions,
            RingLookupTrace lastLookupTrace,
            Instant timestamp
    ) {
    }

    public record SeedKeysRequest(
            @Min(1) @Max(2000) Integer count,
            String prefix
    ) {
    }

    public record SeedKeysResponse(
            int keysRequested,
            int keysStored,
            String prefix,
            Map<String, Long> distribution,
            double durationMs,
            double stdDev,
            double skewRatio
    ) {
    }

    public record CompareRebalanceRequest(
            @Min(10) @Max(5000) Integer keyCount,
            @Min(1) @Max(200) Integer vnodes
    ) {
    }

    public record RebalanceScenario(
            String label,
            String transition,
            int totalKeys,
            int consistentMoved,
            double consistentMovePercent,
            int moduloMoved,
            double moduloMovePercent,
            double theoreticalConsistentPercent,
            double savingsPercentPoints
    ) {
    }

    public record CompareRebalanceResponse(
            int keyCount,
            int vnodes,
            boolean includesLiveCounts,
            RebalanceScenario addFourthNode,
            RebalanceScenario removeFourthNode,
            Map<String, Long> beforeDistribution,
            Map<String, Long> afterAddConsistentDistribution,
            Map<String, Long> afterAddModuloDistribution,
            String summary
    ) {
    }

    public record VNodeSweepRequest(
            @Min(50) @Max(10000) Integer keyCount
    ) {
    }

    public record VNodeSweepPoint(
            int vnodesPerNode,
            int totalVirtualNodes,
            double meanKeys,
            double stdDev,
            double coefficientOfVariationPercent,
            long minKeys,
            long maxKeys,
            double skewRatio,
            Map<String, Long> distribution
    ) {
    }

    public record VNodeSweepResponse(
            int keyCount,
            int activeShardCount,
            List<String> shards,
            List<VNodeSweepPoint> points,
            String summary
    ) {
    }

    public record HotKeyDemoRequest(
            String key,
            @Min(10) @Max(1000) Integer requests,
            @Min(2) @Max(8) Integer saltBuckets
    ) {
    }

    public record HotKeyDemoResponse(
            String key,
            int totalRequests,
            int saltBuckets,
            Map<String, Long> unsaltedDistribution,
            Map<String, Long> saltedDistribution,
            String unsaltedHotShard,
            double unsaltedPeakPercent,
            double saltedPeakPercent,
            double reductionFactor
    ) {
    }

    public record CommandLogEntry(
            Instant timestamp,
            String type,
            String key,
            String targetShard,
            String detail,
            double latencyMs
    ) {
    }

    public record MetricsResponse(
            long totalGets,
            long getHits,
            long getMisses,
            long totalPuts,
            long totalKeysSeeded,
            long totalMigrations,
            long totalNodeJoins,
            long totalNodeLeaves,
            long totalFlushes,
            double avgLookupLatencyMs,
            Map<String, Long> hitsByShard,
            Map<String, Long> putsByShard,
            List<MigrationEvent> recentMigrations,
            List<CommandLogEntry> recentCommands,
            Instant timestamp
    ) {
    }

    public record FlushResponse(
            int shardsFlushed,
            long keysDeleted,
            double durationMs
    ) {
    }

    public record ErrorResponse(
            Instant timestamp,
            int status,
            String error,
            String message
    ) {
    }
}
