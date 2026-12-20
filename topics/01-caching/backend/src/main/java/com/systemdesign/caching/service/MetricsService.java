package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.MetricsResponse;
import com.systemdesign.caching.dto.MetricsResponse.AppMetrics;
import com.systemdesign.caching.dto.MetricsResponse.CommandLogEntry;
import com.systemdesign.caching.dto.MetricsResponse.LatencyPoint;
import com.systemdesign.caching.dto.MetricsResponse.RedisMetrics;
import com.systemdesign.caching.model.CacheStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

@Service
public class MetricsService {

    private static final Logger log = LoggerFactory.getLogger(MetricsService.class);
    private static final int MAX_LATENCY_SERIES = 60;
    private static final int MAX_COMMAND_LOG = 150;

    private final StringRedisTemplate redisTemplate;

    private final AtomicLong hits = new AtomicLong();
    private final AtomicLong misses = new AtomicLong();
    private final AtomicLong nullHits = new AtomicLong();
    private final AtomicLong bypasses = new AtomicLong();
    private final AtomicLong writes = new AtomicLong();
    private final AtomicLong evictions = new AtomicLong();
    private final AtomicLong totalDbQueries = new AtomicLong();
    private final AtomicLong totalRedisOps = new AtomicLong();
    private final AtomicLong pendingWriteBehindCount = new AtomicLong();

    private final LongAdder hitLatencyMicros = new LongAdder();
    private final LongAdder hitLatencyCount = new LongAdder();
    private final LongAdder missLatencyMicros = new LongAdder();
    private final LongAdder missLatencyCount = new LongAdder();

    private final AtomicLong latencySeq = new AtomicLong();
    private final AtomicLong commandId = new AtomicLong();

    private final Deque<LatencyPoint> latencySeries = new ArrayDeque<>(MAX_LATENCY_SERIES);
    private final Deque<CommandLogEntry> commandLog = new ArrayDeque<>(MAX_COMMAND_LOG);

    public MetricsService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void recordRequest(String operation, CacheStatus status, double totalLatencyMs, boolean dbQueried) {
        switch (status) {
            case HIT, STAMPEDE_COALESCED -> {
                hits.incrementAndGet();
                hitLatencyMicros.add(Math.round(totalLatencyMs * 1000.0));
                hitLatencyCount.increment();
            }
            case NULL_HIT -> {
                nullHits.incrementAndGet();
                hitLatencyMicros.add(Math.round(totalLatencyMs * 1000.0));
                hitLatencyCount.increment();
            }
            case MISS -> {
                misses.incrementAndGet();
                missLatencyMicros.add(Math.round(totalLatencyMs * 1000.0));
                missLatencyCount.increment();
            }
            case BYPASSED -> bypasses.incrementAndGet();
            case WRITE_THROUGH, WRITE_BEHIND, WRITE_AROUND, INVALIDATED -> writes.incrementAndGet();
        }

        if (dbQueried) {
            totalDbQueries.incrementAndGet();
        }

        LatencyPoint point = new LatencyPoint(
                latencySeq.incrementAndGet(),
                Instant.now(),
                operation,
                status.name(),
                round2(totalLatencyMs)
        );
        synchronized (latencySeries) {
            if (latencySeries.size() >= MAX_LATENCY_SERIES) {
                latencySeries.removeFirst();
            }
            latencySeries.addLast(point);
        }
    }

    public void recordRedisOp() {
        totalRedisOps.incrementAndGet();
    }

    public void recordDbQuery() {
        totalDbQueries.incrementAndGet();
    }

    public void recordEviction(long count) {
        if (count > 0) {
            evictions.addAndGet(count);
        }
    }

    public void incrementPendingWriteBehind() {
        pendingWriteBehindCount.incrementAndGet();
    }

    public void decrementPendingWriteBehind() {
        pendingWriteBehindCount.updateAndGet(current -> Math.max(0, current - 1));
    }

    public long getPendingWriteBehindCount() {
        return pendingWriteBehindCount.get();
    }

    public void recordCommand(String source, String command, String result, double latencyMs) {
        CommandLogEntry entry = new CommandLogEntry(
                commandId.incrementAndGet(),
                Instant.now(),
                source,
                command,
                result,
                round2(latencyMs)
        );
        synchronized (commandLog) {
            if (commandLog.size() >= MAX_COMMAND_LOG) {
                commandLog.removeFirst();
            }
            commandLog.addLast(entry);
        }
    }

    public MetricsResponse getMetrics() {
        long h = hits.get();
        long m = misses.get();
        long nh = nullHits.get();
        long totalCacheLookups = h + nh + m;
        double hitRatioPercent = totalCacheLookups == 0
                ? 0.0
                : round1(((double) (h + nh) / totalCacheLookups) * 100.0);

        long hCount = hitLatencyCount.sum();
        double avgHitLatencyMs = hCount == 0
                ? 0.0
                : round2((hitLatencyMicros.sum() / 1000.0) / hCount);

        long mCount = missLatencyCount.sum();
        double avgMissLatencyMs = mCount == 0
                ? 0.0
                : round2((missLatencyMicros.sum() / 1000.0) / mCount);

        AppMetrics app = new AppMetrics(
                h,
                m,
                nh,
                bypasses.get(),
                hitRatioPercent,
                writes.get(),
                evictions.get(),
                avgHitLatencyMs,
                avgMissLatencyMs,
                totalDbQueries.get(),
                totalRedisOps.get(),
                pendingWriteBehindCount.get(),
                h + nh
        );

        List<LatencyPoint> seriesSnapshot;
        synchronized (latencySeries) {
            seriesSnapshot = new ArrayList<>(latencySeries);
        }

        List<CommandLogEntry> logSnapshot;
        synchronized (commandLog) {
            logSnapshot = new ArrayList<>(commandLog);
        }

        return new MetricsResponse(app, readRedisMetrics(), seriesSnapshot, logSnapshot);
    }

    public void reset() {
        hits.set(0);
        misses.set(0);
        nullHits.set(0);
        bypasses.set(0);
        writes.set(0);
        evictions.set(0);
        totalDbQueries.set(0);
        totalRedisOps.set(0);
        hitLatencyMicros.reset();
        hitLatencyCount.reset();
        missLatencyMicros.reset();
        missLatencyCount.reset();
        latencySeq.set(0);
        commandId.set(0);

        synchronized (latencySeries) {
            latencySeries.clear();
        }
        synchronized (commandLog) {
            commandLog.clear();
        }
    }

    public RedisMetrics readRedisMetrics() {
        try {
            RedisMetrics metrics = redisTemplate.execute((RedisCallback<RedisMetrics>) this::extractRedisMetrics);
            if (metrics != null) {
                return metrics;
            }
        } catch (Exception ex) {
            log.debug("Unable to read live Redis INFO metrics: {}", ex.getMessage());
        }
        return disconnectedRedisMetrics();
    }

    private RedisMetrics extractRedisMetrics(RedisConnection connection) {
        Properties memory = safeInfo(connection, "memory");
        Properties stats = safeInfo(connection, "stats");
        Properties clients = safeInfo(connection, "clients");
        Properties server = safeInfo(connection, "server");

        long dbSize = 0L;
        try {
            Long rawSize = connection.serverCommands().dbSize();
            if (rawSize != null) {
                dbSize = rawSize;
            }
        } catch (Exception ignored) {
            dbSize = 0L;
        }

        String usedMemoryHuman = memory.getProperty("used_memory_human", "0B");
        long usedMemoryBytes = parseLong(memory.getProperty("used_memory"), 0L);
        long maxMemoryBytes = parseLong(memory.getProperty("maxmemory"), 0L);
        String maxMemoryPolicy = memory.getProperty("maxmemory_policy", "unknown");
        long connectedClients = parseLong(clients.getProperty("connected_clients"), 0L);
        long keyspaceHits = parseLong(stats.getProperty("keyspace_hits"), 0L);
        long keyspaceMisses = parseLong(stats.getProperty("keyspace_misses"), 0L);
        long evictedKeys = parseLong(stats.getProperty("evicted_keys"), 0L);
        long expiredKeys = parseLong(stats.getProperty("expired_keys"), 0L);
        long uptimeSeconds = parseLong(server.getProperty("uptime_in_seconds"), 0L);

        return new RedisMetrics(
                true,
                usedMemoryHuman,
                usedMemoryBytes,
                maxMemoryBytes,
                maxMemoryPolicy,
                connectedClients,
                dbSize,
                keyspaceHits,
                keyspaceMisses,
                evictedKeys,
                expiredKeys,
                uptimeSeconds
        );
    }

    private Properties safeInfo(RedisConnection connection, String section) {
        try {
            Properties props = connection.serverCommands().info(section);
            return props != null ? props : new Properties();
        } catch (Exception ex) {
            return new Properties();
        }
    }

    private RedisMetrics disconnectedRedisMetrics() {
        return new RedisMetrics(
                false,
                "0B",
                0L,
                0L,
                "unknown",
                0L,
                0L,
                0L,
                0L,
                0L,
                0L,
                0L
        );
    }

    private long parseLong(String value, long fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        try {
            return Long.parseLong(value.trim());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    public static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    public static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
