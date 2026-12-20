package com.systemdesign.sharding.service;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.CreateOrderRequest;
import com.systemdesign.sharding.model.CreateOrderResponse;
import com.systemdesign.sharding.model.HealthResponse;
import com.systemdesign.sharding.model.LabConfig;
import com.systemdesign.sharding.model.LookupResponse;
import com.systemdesign.sharding.model.OrderRecord;
import com.systemdesign.sharding.model.ScatterGatherResponse;
import com.systemdesign.sharding.model.ScatterGatherResponse.ShardQueryBreakdown;
import com.systemdesign.sharding.model.ShardStats;
import com.systemdesign.sharding.model.ShardsOverviewResponse;
import com.systemdesign.sharding.model.TraceStep;
import com.systemdesign.sharding.router.RoutingDecision;
import com.systemdesign.sharding.router.ShardRouter;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
public class OrderShardingService {

    private static final Map<String, Integer> NODE_PORTS = Map.of(
            "shard-0", 5440,
            "shard-1", 5441,
            "shard-2", 5442,
            "replica-0", 5443
    );

    private static final String INSERT_OR_UPDATE_ORDER = """
            INSERT INTO orders (order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
            ON CONFLICT (order_id) DO UPDATE SET
                user_id = EXCLUDED.user_id,
                region = EXCLUDED.region,
                amount = EXCLUDED.amount,
                status = EXCLUDED.status,
                shard_source = EXCLUDED.shard_source,
                version = orders.version + 1,
                updated_at = EXCLUDED.updated_at
            RETURNING order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at
            """;

    private static final String FIND_BY_ORDER_ID = """
            SELECT order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at
            FROM orders
            WHERE order_id = ?
            """;

    private static final String COUNT_SQL = "SELECT COUNT(*) FROM orders";

    private static final String SAMPLE_ROWS_SQL = """
            SELECT order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at
            FROM orders
            ORDER BY updated_at DESC
            LIMIT 12
            """;

    private static final RowMapper<OrderRecord> ORDER_MAPPER = (rs, rowNum) -> new OrderRecord(
            rs.getString("order_id"),
            rs.getLong("user_id"),
            rs.getString("region"),
            rs.getBigDecimal("amount"),
            rs.getString("status"),
            rs.getString("shard_source"),
            rs.getLong("version"),
            rs.getTimestamp("created_at").toInstant(),
            rs.getTimestamp("updated_at").toInstant()
    );

    private final Map<String, JdbcTemplate> shardJdbcs;
    private final JdbcTemplate replicaJdbc;
    private final ShardRouter router;
    private final LabStateService state;
    private final ReplicationService replication;
    private final ExecutorService scatterPool;

    public OrderShardingService(
            @Qualifier("shardJdbcTemplates") Map<String, JdbcTemplate> shardJdbcs,
            @Qualifier("replicaJdbcTemplate") JdbcTemplate replicaJdbc,
            ShardRouter router,
            LabStateService state,
            ReplicationService replication
    ) {
        this.shardJdbcs = shardJdbcs;
        this.replicaJdbc = replicaJdbc;
        this.router = router;
        this.state = state;
        this.replication = replication;
        this.scatterPool = Executors.newFixedThreadPool(3, r -> {
            Thread t = new Thread(r, "scatter-gather-worker");
            t.setDaemon(true);
            return t;
        });
    }

    public HealthResponse checkHealth() {
        Map<String, String> shardHealth = new LinkedHashMap<>();
        boolean allUp = true;
        for (String shardId : ShardDataSourceConfig.PRIMARY_SHARDS) {
            boolean up = ping(shardJdbcs.get(shardId));
            shardHealth.put(shardId, up ? "UP" : "DOWN");
            if (!up) {
                allUp = false;
            }
        }
        boolean replicaUp = ping(replicaJdbc);
        if (!replicaUp) {
            allUp = false;
        }
        return new HealthResponse(allUp ? "UP" : "DEGRADED", shardHealth, replicaUp ? "UP" : "DOWN", Instant.now());
    }

    public CreateOrderResponse createOrder(CreateOrderRequest req) {
        return createOrderInternal(req, state.getConfig().replicationLagMs(), true);
    }

    public CreateOrderResponse createOrderInternal(CreateOrderRequest req, int lagMs, boolean queueReplication) {
        long totalStart = System.nanoTime();
        LabConfig cfg = state.getConfig();
        String normRegion = ShardRouter.normalizeRegion(req.region());
        String status = (req.status() == null || req.status().isBlank()) ? "CREATED" : req.status().trim().toUpperCase();

        RoutingDecision decision = router.route(cfg.strategy(), req.userId(), normRegion);
        List<TraceStep> steps = new ArrayList<>();
        steps.add(new TraceStep("ROUTE", decision.shardId(), decision.reason(), 0.05, "OK"));

        Instant now = Instant.now();
        long dbStart = System.nanoTime();
        JdbcTemplate targetJdbc = shardJdbcs.get(decision.shardId());
        OrderRecord saved = targetJdbc.queryForObject(
                INSERT_OR_UPDATE_ORDER,
                ORDER_MAPPER,
                req.orderId().trim(),
                req.userId(),
                normRegion,
                req.amount(),
                status,
                decision.shardId(),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        double dbMs = (System.nanoTime() - dbStart) / 1_000_000.0;
        steps.add(new TraceStep("WRITE_PRIMARY", decision.shardId(),
                "Upserted " + saved.orderId() + " (v" + saved.version() + ")", LabStateService.round2(dbMs), "OK"));

        state.logQuery(
                "WRITE",
                decision.shardId(),
                "INSERT INTO orders (order_id, user_id, region, amount, status, shard_source) VALUES ('"
                        + saved.orderId() + "', " + saved.userId() + ", '" + saved.region() + "', "
                        + saved.amount() + ", '" + saved.status() + "', '" + decision.shardId() + "') ON CONFLICT DO UPDATE",
                decision.reason(),
                dbMs,
                "OK"
        );

        if (queueReplication) {
            replication.enqueueReplication(saved, lagMs);
            steps.add(new TraceStep("QUEUE_REPLICA", ShardDataSourceConfig.REPLICA_ID,
                    "Scheduled async ship in " + lagMs + "ms", 0.02, "QUEUED"));
        }

        double totalMs = (System.nanoTime() - totalStart) / 1_000_000.0;
        state.recordWrite(decision.shardId(), totalMs);

        return new CreateOrderResponse(
                saved,
                cfg.strategy().name(),
                decision.shardId(),
                decision.reason(),
                queueReplication,
                lagMs,
                replication.getPendingCount(),
                LabStateService.round2(totalMs),
                steps
        );
    }

    public LookupResponse lookupOrder(String orderId, Long userId, String region) {
        LabConfig cfg = state.getConfig();
        return lookupOrderWithPolicy(orderId, userId, region, cfg.readFromReplica(), cfg.readYourWritesEnabled(), true);
    }

    public LookupResponse lookupOrderWithPolicy(
            String orderId,
            Long userId,
            String region,
            boolean readFromReplica,
            boolean readYourWritesEnabled,
            boolean recordMetrics
    ) {
        long start = System.nanoTime();
        LabConfig cfg = state.getConfig();
        String cleanOrderId = orderId == null ? "" : orderId.trim();
        long effectiveUserId = userId == null ? 0L : userId;
        String normRegion = ShardRouter.normalizeRegion(region);

        RoutingDecision primaryDecision = router.route(cfg.strategy(), effectiveUserId, normRegion);
        String expectedPrimary = primaryDecision.shardId();
        List<TraceStep> steps = new ArrayList<>();
        steps.add(new TraceStep("ROUTE", expectedPrimary, primaryDecision.reason(), 0.04, "OK"));

        boolean stickyToPrimary = false;
        String servedBy = expectedPrimary;

        if (readFromReplica) {
            if (readYourWritesEnabled && userId != null && state.isUserStickyToPrimary(userId, System.currentTimeMillis())) {
                stickyToPrimary = true;
                servedBy = expectedPrimary;
                steps.add(new TraceStep("RYOW_GUARD", expectedPrimary,
                        "Recent write for userId=" + userId + " within lag window; pinning read to primary",
                        0.03, "STICKY"));
            } else {
                servedBy = ShardDataSourceConfig.REPLICA_ID;
                steps.add(new TraceStep("READ_POLICY", servedBy,
                        readYourWritesEnabled
                                ? "No active write fence for userId=" + effectiveUserId + "; routing to replica"
                                : "Read-Your-Writes disabled; routing directly to replica-0",
                        0.02, "REPLICA"));
            }
        }

        long dbStart = System.nanoTime();
        JdbcTemplate targetJdbc = ShardDataSourceConfig.REPLICA_ID.equals(servedBy)
                ? replicaJdbc
                : shardJdbcs.get(servedBy);
        Optional<OrderRecord> found = findOne(targetJdbc, cleanOrderId);
        double dbMs = (System.nanoTime() - dbStart) / 1_000_000.0;

        boolean staleDetected = false;
        OrderRecord resultOrder = found.orElse(null);

        // If served from replica, compare against primary to detect real stale / missing rows.
        if (ShardDataSourceConfig.REPLICA_ID.equals(servedBy)) {
            Optional<OrderRecord> primaryRow = findOne(shardJdbcs.get(expectedPrimary), cleanOrderId);
            if (primaryRow.isPresent()) {
                if (found.isEmpty() || found.get().version() < primaryRow.get().version()) {
                    staleDetected = true;
                    steps.add(new TraceStep("STALE_CHECK", expectedPrimary,
                            found.isEmpty()
                                    ? "Replica miss while primary holds v" + primaryRow.get().version() + " (replication lag!)"
                                    : "Replica v" + found.get().version() + " trails primary v" + primaryRow.get().version(),
                            0.05, "STALE"));
                }
            }
        }

        steps.add(new TraceStep("FETCH", servedBy,
                found.isPresent() ? "Returned " + found.get().orderId() + " (v" + found.get().version() + ")" : "0 rows returned",
                LabStateService.round2(dbMs),
                staleDetected ? "STALE" : (found.isPresent() ? "HIT" : "MISS")));

        double totalMs = (System.nanoTime() - start) / 1_000_000.0;
        String outcome = staleDetected ? "STALE_READ" : (found.isPresent() ? "HIT" : "MISS");

        state.logQuery(
                stickyToPrimary ? "READ_RYOW" : "READ_TARGETED",
                servedBy,
                "SELECT * FROM orders WHERE order_id = '" + cleanOrderId + "'",
                staleDetected ? "Stale read detected on replica-0" : (stickyToPrimary ? "RYOW pinned to primary" : primaryDecision.reason()),
                dbMs,
                outcome
        );

        if (recordMetrics) {
            state.recordTargetedRead(servedBy, stickyToPrimary, staleDetected, totalMs);
        }

        return new LookupResponse(
                cleanOrderId,
                userId,
                normRegion,
                cfg.strategy().name(),
                expectedPrimary,
                servedBy,
                readFromReplica,
                stickyToPrimary,
                staleDetected,
                LabStateService.round2(totalMs),
                resultOrder,
                steps
        );
    }

    public ScatterGatherResponse scatterGather(String regionFilter, int limit) {
        long totalStart = System.nanoTime();
        int safeLimit = Math.max(1, Math.min(200, limit));
        String normFilter = (regionFilter == null || regionFilter.isBlank() || regionFilter.equalsIgnoreCase("ALL"))
                ? null
                : ShardRouter.normalizeRegion(regionFilter);

        List<CompletableFuture<ShardFetchResult>> futures = ShardDataSourceConfig.PRIMARY_SHARDS.stream()
                .map(shardId -> CompletableFuture.supplyAsync(
                        () -> queryShardForScatter(shardId, normFilter, safeLimit), scatterPool))
                .toList();

        List<ShardFetchResult> shardResults = futures.stream().map(CompletableFuture::join).toList();
        double totalMs = (System.nanoTime() - totalStart) / 1_000_000.0;

        Map<String, ShardQueryBreakdown> perShard = new LinkedHashMap<>();
        List<OrderRecord> merged = new ArrayList<>();
        List<TraceStep> steps = new ArrayList<>();
        int totalScanned = 0;
        double slowest = 0.0;
        double sumShardMs = 0.0;

        for (ShardFetchResult sr : shardResults) {
            perShard.put(sr.shardId(), new ShardQueryBreakdown(
                    sr.rowsScanned(), sr.rows().size(), LabStateService.round2(sr.latencyMs()), sr.status()));
            totalScanned += sr.rowsScanned();
            slowest = Math.max(slowest, sr.latencyMs());
            sumShardMs += sr.latencyMs();
            merged.addAll(sr.rows());
            steps.add(new TraceStep("SCATTER_QUERY", sr.shardId(),
                    "Scanned " + sr.rowsScanned() + " rows, matched " + sr.rows().size(),
                    LabStateService.round2(sr.latencyMs()), sr.status()));
        }

        merged.sort(Comparator.comparing(OrderRecord::updatedAt).reversed());
        List<OrderRecord> trimmed = merged.size() > safeLimit ? merged.subList(0, safeLimit) : merged;

        steps.add(new TraceStep("GATHER_MERGE", "router",
                "Merged " + merged.size() + " rows across 3 shards -> returning top " + trimmed.size(),
                0.08, "OK"));

        double avgSingleShardMs = shardResults.isEmpty() ? 0.0 : sumShardMs / shardResults.size();
        state.recordScatterGather(totalMs);
        state.logQuery(
                "SCATTER_GATHER",
                "shard-0,shard-1,shard-2",
                normFilter == null
                        ? "SELECT * FROM orders ORDER BY updated_at DESC LIMIT " + safeLimit
                        : "SELECT * FROM orders WHERE region = '" + normFilter + "' ORDER BY updated_at DESC LIMIT " + safeLimit,
                "Queried all 3 primaries in parallel; scanned " + totalScanned + " rows",
                totalMs,
                "FAN_OUT"
        );

        return new ScatterGatherResponse(
                normFilter == null ? "ALL" : normFilter,
                safeLimit,
                ShardDataSourceConfig.PRIMARY_SHARDS.size(),
                totalScanned,
                trimmed.size(),
                LabStateService.round2(totalMs),
                LabStateService.round2(avgSingleShardMs),
                LabStateService.round2(slowest),
                perShard,
                trimmed,
                steps
        );
    }

    private ShardFetchResult queryShardForScatter(String shardId, String normRegion, int limit) {
        long start = System.nanoTime();
        JdbcTemplate jdbc = shardJdbcs.get(shardId);
        try {
            int scanned = Optional.ofNullable(jdbc.queryForObject(COUNT_SQL, Integer.class)).orElse(0);
            List<OrderRecord> rows;
            if (normRegion == null) {
                rows = jdbc.query(
                        "SELECT order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at " +
                                "FROM orders ORDER BY updated_at DESC LIMIT ?",
                        ORDER_MAPPER, limit);
            } else {
                rows = jdbc.query(
                        "SELECT order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at " +
                                "FROM orders WHERE region = ? ORDER BY updated_at DESC LIMIT ?",
                        ORDER_MAPPER, normRegion, limit);
            }
            return new ShardFetchResult(shardId, scanned, rows, (System.nanoTime() - start) / 1_000_000.0, "OK");
        } catch (Exception ex) {
            return new ShardFetchResult(shardId, 0, List.of(), (System.nanoTime() - start) / 1_000_000.0, "ERROR");
        }
    }

    public ShardsOverviewResponse getOverview() {
        List<ShardStats> shardStats = new ArrayList<>();
        long totalPrimary = 0L;
        List<Long> rawCounts = new ArrayList<>();

        for (String shardId : ShardDataSourceConfig.PRIMARY_SHARDS) {
            JdbcTemplate jdbc = shardJdbcs.get(shardId);
            long count = safeCount(jdbc);
            String status = ping(jdbc) ? "UP" : "DOWN";
            List<OrderRecord> samples = status.equals("UP") ? safeSamples(jdbc) : List.of();
            totalPrimary += count;
            rawCounts.add(count);
            shardStats.add(new ShardStats(shardId, NODE_PORTS.get(shardId), count, status, 0.0, samples));
        }

        // Compute percentage share for each shard
        List<ShardStats> withShare = new ArrayList<>();
        for (ShardStats s : shardStats) {
            double pct = totalPrimary == 0 ? 0.0 : LabStateService.round2((s.rowCount() * 100.0) / totalPrimary);
            withShare.add(new ShardStats(s.shardId(), s.port(), s.rowCount(), s.status(), pct, s.sampleRows()));
        }

        long replicaCount = safeCount(replicaJdbc);
        boolean replicaUp = ping(replicaJdbc);
        List<OrderRecord> replicaSamples = replicaUp ? safeSamples(replicaJdbc) : List.of();
        double replicaPct = totalPrimary == 0 ? 0.0 : LabStateService.round2((replicaCount * 100.0) / totalPrimary);
        ShardStats replicaStats = new ShardStats(
                ShardDataSourceConfig.REPLICA_ID,
                NODE_PORTS.get(ShardDataSourceConfig.REPLICA_ID),
                replicaCount,
                replicaUp ? "UP" : "DOWN",
                replicaPct,
                replicaSamples
        );

        DistributionStats dist = computeDistributionStats(rawCounts);
        var lagItems = replication.getPendingLagItems();

        return new ShardsOverviewResponse(
                state.getConfig().strategy().name(),
                totalPrimary,
                replicaCount,
                lagItems.size(),
                lagItems,
                dist.skewRatio(),
                dist.stdDev(),
                dist.skewRatio() >= 1.8 && totalPrimary >= 6,
                withShare,
                replicaStats,
                state.getRecentQueries(),
                Instant.now()
        );
    }

    public void resetAllShards() {
        replication.cancelAllPending();
        for (String shardId : ShardDataSourceConfig.PRIMARY_SHARDS) {
            shardJdbcs.get(shardId).execute("TRUNCATE TABLE orders");
        }
        replicaJdbc.execute("TRUNCATE TABLE orders");
        state.logQuery("RESET", "all-nodes", "TRUNCATE TABLE orders",
                "Cleared orders on shard-0, shard-1, shard-2, replica-0 and flushed pending lag queue", 0.0, "OK");
    }

    public static DistributionStats computeDistributionStats(List<Long> counts) {
        if (counts.isEmpty()) {
            return new DistributionStats(1.0, 0.0);
        }
        long min = Long.MAX_VALUE;
        long max = Long.MIN_VALUE;
        double sum = 0.0;
        for (long c : counts) {
            min = Math.min(min, c);
            max = Math.max(max, c);
            sum += c;
        }
        if (max == 0) {
            return new DistributionStats(1.0, 0.0);
        }
        double mean = sum / counts.size();
        double variance = 0.0;
        for (long c : counts) {
            double diff = c - mean;
            variance += diff * diff;
        }
        double stdDev = Math.sqrt(variance / counts.size());
        double skewRatio = min == 0 ? (double) max : ((double) max / (double) min);
        return new DistributionStats(LabStateService.round2(skewRatio), LabStateService.round2(stdDev));
    }

    public Optional<OrderRecord> findOneOnReplica(String orderId) {
        return findOne(replicaJdbc, orderId);
    }

    private Optional<OrderRecord> findOne(JdbcTemplate jdbc, String orderId) {
        List<OrderRecord> rows = jdbc.query(FIND_BY_ORDER_ID, ORDER_MAPPER, orderId);
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    private boolean ping(JdbcTemplate jdbc) {
        try {
            Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
            return one != null && one == 1;
        } catch (Exception ex) {
            return false;
        }
    }

    private long safeCount(JdbcTemplate jdbc) {
        try {
            Long c = jdbc.queryForObject(COUNT_SQL, Long.class);
            return c == null ? 0L : c;
        } catch (Exception ex) {
            return 0L;
        }
    }

    private List<OrderRecord> safeSamples(JdbcTemplate jdbc) {
        try {
            return jdbc.query(SAMPLE_ROWS_SQL, ORDER_MAPPER);
        } catch (Exception ex) {
            return List.of();
        }
    }

    @PreDestroy
    public void shutdown() {
        scatterPool.shutdownNow();
    }

    public record DistributionStats(double skewRatio, double stdDev) {
    }

    private record ShardFetchResult(String shardId, int rowsScanned, List<OrderRecord> rows, double latencyMs, String status) {
    }
}
