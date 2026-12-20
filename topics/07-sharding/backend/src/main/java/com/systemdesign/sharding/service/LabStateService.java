package com.systemdesign.sharding.service;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.LabConfig;
import com.systemdesign.sharding.model.MetricsResponse;
import com.systemdesign.sharding.model.QueryLogEntry;
import com.systemdesign.sharding.model.ShardingStrategy;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.LongAdder;

@Service
public class LabStateService {

    private static final int MAX_QUERY_LOGS = 80;

    private final AtomicReference<LabConfig> configRef = new AtomicReference<>(
            new LabConfig(ShardingStrategy.HASH_MODULO, 1200, false, true)
    );

    // Per-user recent write timestamps (epoch millis) for Read-Your-Own-Writes stickiness
    private final ConcurrentHashMap<Long, WriteFence> lastWriteByUser = new ConcurrentHashMap<>();

    // Metrics
    private final LongAdder totalWrites = new LongAdder();
    private final LongAdder totalTargetedReads = new LongAdder();
    private final LongAdder totalScatterGatherReads = new LongAdder();
    private final LongAdder replicaReadsServed = new LongAdder();
    private final LongAdder primaryReadsServed = new LongAdder();
    private final LongAdder ryowStickyRedirects = new LongAdder();
    private final LongAdder staleReadsDetected = new LongAdder();
    private final LongAdder replicationsQueued = new LongAdder();
    private final LongAdder replicationsCompleted = new LongAdder();

    private final AtomicLong totalWriteLatencyMicros = new AtomicLong();
    private final AtomicLong totalTargetedReadLatencyMicros = new AtomicLong();
    private final AtomicLong totalScatterGatherLatencyMicros = new AtomicLong();

    private final Map<String, LongAdder> writesByShard = new ConcurrentHashMap<>();
    private final Map<String, LongAdder> readsByNode = new ConcurrentHashMap<>();

    // Recent SQL / routing console log
    private final Deque<QueryLogEntry> queryLog = new ArrayDeque<>();
    private final AtomicLong logSeq = new AtomicLong(1);

    public LabStateService() {
        initMaps();
    }

    private void initMaps() {
        for (String shard : ShardDataSourceConfig.PRIMARY_SHARDS) {
            writesByShard.put(shard, new LongAdder());
            readsByNode.put(shard, new LongAdder());
        }
        readsByNode.put(ShardDataSourceConfig.REPLICA_ID, new LongAdder());
    }

    public LabConfig getConfig() {
        return configRef.get();
    }

    public LabConfig updateConfig(LabConfig next) {
        LabConfig sanitized = new LabConfig(
                next.strategy(),
                Math.max(0, Math.min(5000, next.replicationLagMs())),
                next.readFromReplica(),
                next.readYourWritesEnabled()
        );
        configRef.set(sanitized);
        return sanitized;
    }

    public void recordUserWrite(long userId, String primaryShard, long lagMs) {
        long now = System.currentTimeMillis();
        long expiresAt = now + Math.max(0L, lagMs);
        lastWriteByUser.compute(userId, (k, existing) -> {
            if (existing == null || expiresAt >= existing.stickyUntilEpochMs()) {
                return new WriteFence(now, expiresAt, primaryShard);
            }
            return existing;
        });
    }

    public boolean isUserStickyToPrimary(long userId, long nowEpochMs) {
        WriteFence fence = lastWriteByUser.get(userId);
        if (fence == null) {
            return false;
        }
        if (nowEpochMs < fence.stickyUntilEpochMs()) {
            return true;
        }
        lastWriteByUser.remove(userId, fence);
        return false;
    }

    public void clearWriteFences() {
        lastWriteByUser.clear();
    }

    public void recordWrite(String shardId, double latencyMs) {
        totalWrites.increment();
        totalWriteLatencyMicros.addAndGet(Math.round(latencyMs * 1000.0));
        writesByShard.computeIfAbsent(shardId, k -> new LongAdder()).increment();
    }

    public void recordTargetedRead(String servedBy, boolean ryowRedirect, boolean stale, double latencyMs) {
        totalTargetedReads.increment();
        totalTargetedReadLatencyMicros.addAndGet(Math.round(latencyMs * 1000.0));
        if (ShardDataSourceConfig.REPLICA_ID.equals(servedBy)) {
            replicaReadsServed.increment();
        } else {
            primaryReadsServed.increment();
        }
        readsByNode.computeIfAbsent(servedBy, k -> new LongAdder()).increment();
        if (ryowRedirect) {
            ryowStickyRedirects.increment();
        }
        if (stale) {
            staleReadsDetected.increment();
        }
    }

    public void recordScatterGather(double latencyMs) {
        totalScatterGatherReads.increment();
        totalScatterGatherLatencyMicros.addAndGet(Math.round(latencyMs * 1000.0));
        for (String shard : ShardDataSourceConfig.PRIMARY_SHARDS) {
            readsByNode.computeIfAbsent(shard, k -> new LongAdder()).increment();
        }
    }

    public void recordReplicationQueued() {
        replicationsQueued.increment();
    }

    public void recordReplicationCompleted() {
        replicationsCompleted.increment();
    }

    public void logQuery(String operation, String targetNode, String sql, String detail, double durationMs, String outcome) {
        QueryLogEntry entry = new QueryLogEntry(
                logSeq.getAndIncrement(),
                Instant.now(),
                operation,
                targetNode,
                sql,
                detail,
                round2(durationMs),
                outcome
        );
        synchronized (queryLog) {
            queryLog.addFirst(entry);
            while (queryLog.size() > MAX_QUERY_LOGS) {
                queryLog.removeLast();
            }
        }
    }

    public List<QueryLogEntry> getRecentQueries() {
        synchronized (queryLog) {
            return new ArrayList<>(queryLog);
        }
    }

    public void clearLogs() {
        synchronized (queryLog) {
            queryLog.clear();
        }
    }

    public MetricsResponse getMetrics() {
        long w = totalWrites.sum();
        long tr = totalTargetedReads.sum();
        long sg = totalScatterGatherReads.sum();

        Map<String, Long> wByShard = new LinkedHashMap<>();
        for (String shard : ShardDataSourceConfig.PRIMARY_SHARDS) {
            wByShard.put(shard, writesByShard.getOrDefault(shard, new LongAdder()).sum());
        }
        Map<String, Long> rByNode = new LinkedHashMap<>();
        for (String shard : ShardDataSourceConfig.PRIMARY_SHARDS) {
            rByNode.put(shard, readsByNode.getOrDefault(shard, new LongAdder()).sum());
        }
        rByNode.put(ShardDataSourceConfig.REPLICA_ID,
                readsByNode.getOrDefault(ShardDataSourceConfig.REPLICA_ID, new LongAdder()).sum());

        return new MetricsResponse(
                w,
                tr,
                sg,
                replicaReadsServed.sum(),
                primaryReadsServed.sum(),
                ryowStickyRedirects.sum(),
                staleReadsDetected.sum(),
                replicationsQueued.sum(),
                replicationsCompleted.sum(),
                avgMs(totalWriteLatencyMicros.get(), w),
                avgMs(totalTargetedReadLatencyMicros.get(), tr),
                avgMs(totalScatterGatherLatencyMicros.get(), sg),
                wByShard,
                rByNode,
                Instant.now()
        );
    }

    public void resetMetrics() {
        totalWrites.reset();
        totalTargetedReads.reset();
        totalScatterGatherReads.reset();
        replicaReadsServed.reset();
        primaryReadsServed.reset();
        ryowStickyRedirects.reset();
        staleReadsDetected.reset();
        replicationsQueued.reset();
        replicationsCompleted.reset();
        totalWriteLatencyMicros.set(0);
        totalTargetedReadLatencyMicros.set(0);
        totalScatterGatherLatencyMicros.set(0);
        writesByShard.values().forEach(LongAdder::reset);
        readsByNode.values().forEach(LongAdder::reset);
        clearLogs();
    }

    private static double avgMs(long totalMicros, long count) {
        if (count == 0) {
            return 0.0;
        }
        return round2((totalMicros / 1000.0) / count);
    }

    public static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private record WriteFence(long writtenAtEpochMs, long stickyUntilEpochMs, String primaryShard) {
    }
}
