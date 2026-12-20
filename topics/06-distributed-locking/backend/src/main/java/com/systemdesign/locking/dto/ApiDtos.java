package com.systemdesign.locking.dto;

import com.systemdesign.locking.domain.LockMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

public final class ApiDtos {

    private ApiDtos() {
    }

    public record HealthResponse(
            String status,
            int redisNodesUp,
            int redisNodesTotal,
            String postgres,
            List<NodeHealthStatus> nodes,
            Instant timestamp
    ) {
    }

    public record NodeHealthStatus(
            int index,
            String name,
            String host,
            int port,
            boolean reachable,
            boolean partitioned,
            boolean up,
            String error
    ) {
    }

    public record LockConfigDto(
            LockMode mode,
            long defaultLeaseMs,
            boolean fencingTokensEnabled,
            long clockDriftAllowanceMs
    ) {
    }

    public record UpdateConfigRequest(
            @NotNull LockMode mode,
            @Min(200) @Max(60000) long defaultLeaseMs,
            boolean fencingTokensEnabled,
            @Min(0) @Max(5000) long clockDriftAllowanceMs
    ) {
    }

    public record NodePartitionRequest(
            boolean partitioned
    ) {
    }

    public record NodesResponse(
            List<NodeHealthStatus> nodes,
            int availableCount,
            int quorumRequired
    ) {
    }

    public record AcquireLockRequest(
            @NotBlank String resourceKey,
            @NotBlank String owner,
            @Min(200) @Max(60000) Long leaseMs
    ) {
    }

    public record NodeOperationResult(
            int index,
            String name,
            boolean success,
            boolean partitioned,
            String action,
            long latencyMs,
            String detail
    ) {
    }

    public record AcquireLockResponse(
            boolean acquired,
            LockMode mode,
            String resourceKey,
            String owner,
            String lockValue,
            Long fencingToken,
            long leaseMs,
            long validityMs,
            int nodesGranted,
            int quorumRequired,
            boolean rolledBack,
            long elapsedMs,
            List<NodeOperationResult> nodeResults,
            List<String> steps
    ) {
    }

    public record RenewLockRequest(
            @NotBlank String resourceKey,
            @NotBlank String owner,
            @NotBlank String lockValue,
            @Min(200) @Max(60000) Long leaseMs
    ) {
    }

    public record RenewLockResponse(
            boolean renewed,
            LockMode mode,
            String resourceKey,
            String owner,
            String lockValue,
            long leaseMs,
            int nodesRenewed,
            int quorumRequired,
            long elapsedMs,
            List<NodeOperationResult> nodeResults,
            List<String> steps
    ) {
    }

    public record ReleaseLockRequest(
            @NotBlank String resourceKey,
            @NotBlank String owner,
            @NotBlank String lockValue
    ) {
    }

    public record ReleaseLockResponse(
            boolean released,
            LockMode mode,
            String resourceKey,
            String owner,
            String lockValue,
            int nodesReleased,
            int nodesChecked,
            long elapsedMs,
            List<NodeOperationResult> nodeResults,
            List<String> steps
    ) {
    }

    public record WriteResourceRequest(
            @NotBlank String resourceKey,
            @NotBlank String owner,
            @Min(0) long fencingToken,
            @NotBlank String value
    ) {
    }

    public record WriteResourceResponse(
            boolean accepted,
            boolean fencingEnabled,
            boolean staleToken,
            String resourceKey,
            String owner,
            long submittedToken,
            long previousToken,
            long currentToken,
            String currentValue,
            String currentOwner,
            String reason,
            List<String> steps,
            Instant timestamp
    ) {
    }

    public record RedisLockEntry(
            String key,
            String value,
            long pttlMs
    ) {
    }

    public record RedisNodeLocks(
            int index,
            String name,
            boolean reachable,
            boolean partitioned,
            List<RedisLockEntry> locks,
            String error
    ) {
    }

    public record ProtectedResourceDto(
            String resourceKey,
            String value,
            String lastOwner,
            long lastFencingToken,
            Instant updatedAt
    ) {
    }

    public record WriteHistoryDto(
            Long id,
            String resourceKey,
            String owner,
            long fencingToken,
            String attemptedValue,
            long previousToken,
            boolean accepted,
            boolean fencingEnabled,
            String reason,
            Instant createdAt
    ) {
    }

    public record LockStateResponse(
            List<RedisNodeLocks> nodes,
            List<ProtectedResourceDto> resources,
            List<WriteHistoryDto> writeHistory,
            long nextFencingToken,
            int activeLockKeyCount,
            Instant timestamp
    ) {
    }

    public record GcPauseExperimentRequest(
            String resourceKey,
            @Min(250) @Max(2000) Long leaseMs
    ) {
    }

    public record TimelineEvent(
            long atMs,
            String actor,
            String phase,
            String status,
            String detail
    ) {
    }

    public record GcPauseExperimentResponse(
            String resourceKey,
            long leaseMs,
            long pauseDurationMs,
            boolean fencingTokensEnabled,
            boolean dataCorrupted,
            boolean staleWriteBlocked,
            long workerAToken,
            long workerBToken,
            String workerAValue,
            String workerBValue,
            String finalDbValue,
            String finalDbOwner,
            long finalDbToken,
            String verdict,
            List<TimelineEvent> timeline
    ) {
    }

    public record ContentionExperimentRequest(
            String resourceKey,
            @Min(2) @Max(32) Integer workers
    ) {
    }

    public record ContentionWorkerResult(
            String worker,
            boolean acquired,
            Long fencingToken,
            int nodesGranted,
            long elapsedMs,
            String detail
    ) {
    }

    public record ContentionExperimentResponse(
            String resourceKey,
            LockMode mode,
            int totalWorkers,
            int winnersCount,
            int failedCount,
            String winner,
            Long winnerToken,
            long totalElapsedMs,
            List<ContentionWorkerResult> results
    ) {
    }

    public record QuorumPartitionRequest(
            @Min(0) @Max(3) int partitionCount
    ) {
    }

    public record QuorumPartitionResponse(
            int partitionCount,
            int nodesAvailable,
            int quorumRequired,
            boolean acquireSucceeded,
            boolean rolledBack,
            int nodesGranted,
            String verdict,
            List<NodeOperationResult> nodeResults,
            List<String> steps,
            boolean originalPartitionStateRestored
    ) {
    }

    public record EventLogEntry(
            Instant timestamp,
            String category,
            String status,
            String summary,
            String detail
    ) {
    }

    public record MetricsResponse(
            long acquireAttempts,
            long acquireSuccesses,
            long acquireFailures,
            long rollbacks,
            long renewAttempts,
            long renewSuccesses,
            long releaseAttempts,
            long releaseSuccesses,
            long writeAttempts,
            long writeAccepted,
            long staleWritesBlocked,
            long staleWritesCorrupted,
            long currentFencingToken,
            int activeLeases,
            int redisNodesUp,
            int redisNodesAvailable,
            List<EventLogEntry> recentEvents
    ) {
    }
}
