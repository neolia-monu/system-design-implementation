package com.systemdesign.sharding.service;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.CreateOrderRequest;
import com.systemdesign.sharding.model.CreateOrderResponse;
import com.systemdesign.sharding.model.LookupResponse;
import com.systemdesign.sharding.model.OrderRecord;
import com.systemdesign.sharding.model.ReplicationLagTestRequest;
import com.systemdesign.sharding.model.ReplicationLagTestResponse;
import com.systemdesign.sharding.model.ReplicationLagTestResponse.ImmediateReadResult;
import com.systemdesign.sharding.model.ShardingStrategy;
import com.systemdesign.sharding.model.SkewTestRequest;
import com.systemdesign.sharding.model.SkewTestResponse;
import com.systemdesign.sharding.model.SkewTestResponse.StrategyComparison;
import com.systemdesign.sharding.model.TraceStep;
import com.systemdesign.sharding.router.ShardRouter;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class ExperimentService {

    private static final String[] ALL_REGIONS = {"US", "EU", "APAC"};

    private final OrderShardingService orderService;
    private final ShardRouter router;
    private final LabStateService state;
    private final AtomicInteger seq = new AtomicInteger(100);

    public ExperimentService(
            OrderShardingService orderService,
            ShardRouter router,
            LabStateService state
    ) {
        this.orderService = orderService;
        this.router = router;
        this.state = state;
    }

    public SkewTestResponse runSkewTest(SkewTestRequest req) {
        long startNs = System.nanoTime();
        String pattern = req.pattern().trim().toUpperCase(Locale.ROOT);
        int count = Math.max(3, Math.min(300, req.count()));
        ShardingStrategy activeStrategy = state.getConfig().strategy();

        List<SyntheticSample> samples = generateSamples(count, pattern);
        Map<String, Long> activeCounts = initShardMap();

        // Insert batch using the active sharding strategy (fast lag=150ms so replica catches up quickly)
        for (SyntheticSample s : samples) {
            CreateOrderRequest createReq = new CreateOrderRequest(
                    s.orderId(), s.userId(), s.region(), s.amount(), "PAID"
            );
            CreateOrderResponse created = orderService.createOrderInternal(createReq, Math.min(state.getConfig().replicationLagMs(), 250), true);
            activeCounts.merge(created.targetShard(), 1L, Long::sum);
        }

        // Compute theoretical distribution for all 3 strategies on the exact same dataset
        List<StrategyComparison> comparisons = new ArrayList<>();
        for (ShardingStrategy strat : ShardingStrategy.values()) {
            Map<String, Long> counts = initShardMap();
            for (SyntheticSample s : samples) {
                String target = router.route(strat, s.userId(), s.region()).shardId();
                counts.merge(target, 1L, Long::sum);
            }
            var stats = OrderShardingService.computeDistributionStats(new ArrayList<>(counts.values()));
            String hottest = findHottestShard(counts);
            comparisons.add(new StrategyComparison(strat.name(), counts, stats.skewRatio(), stats.stdDev(), hottest));
        }

        var activeStats = OrderShardingService.computeDistributionStats(new ArrayList<>(activeCounts.values()));
        String activeHot = findHottestShard(activeCounts);
        double durationMs = LabStateService.round2((System.nanoTime() - startNs) / 1_000_000.0);

        String summary = buildSkewSummary(activeStrategy, pattern, activeHot, activeStats.skewRatio(), activeCounts);

        return new SkewTestResponse(
                activeStrategy.name(),
                pattern,
                count,
                activeCounts,
                activeStats.skewRatio(),
                activeStats.stdDev(),
                activeHot,
                comparisons,
                durationMs,
                summary
        );
    }

    public ReplicationLagTestResponse runReplicationLagTest(ReplicationLagTestRequest req) {
        String orderId = "LAG-" + seq.incrementAndGet() + "-" + ThreadLocalRandom.current().nextInt(100, 999);
        int lagMs = Math.max(50, Math.min(5000, req.lagMs()));
        String region = ShardRouter.normalizeRegion(req.region());
        List<TraceStep> steps = new ArrayList<>();

        CreateOrderResponse created = orderService.createOrderInternal(
                new CreateOrderRequest(orderId, req.userId(), region, req.amount(), "PAID"),
                lagMs,
                true
        );
        steps.add(new TraceStep("WRITE_PRIMARY", created.targetShard(),
                "Committed " + orderId + " on primary; async replication delayed by " + lagMs + "ms",
                created.latencyMs(), "OK"));

        // 1) Immediately read from replica WITHOUT Read-Your-Own-Writes
        LookupResponse withoutRyow = orderService.lookupOrderWithPolicy(orderId, req.userId(), region, true, false, false);
        ImmediateReadResult resWithout = new ImmediateReadResult(
                withoutRyow.servedBy(),
                withoutRyow.order() != null,
                withoutRyow.staleReadDetected(),
                withoutRyow.latencyMs()
        );
        steps.add(new TraceStep("READ_NO_RYOW", resWithout.servedBy(),
                resWithout.found() ? "Replica already had row" : "STALE MISS on replica-0 before lag elapsed!",
                resWithout.latencyMs(), resWithout.staleReadDetected() ? "STALE" : "HIT"));

        // 2) Immediately read WITH Read-Your-Own-Writes enabled
        LookupResponse withRyow = orderService.lookupOrderWithPolicy(orderId, req.userId(), region, true, true, false);
        ImmediateReadResult resWith = new ImmediateReadResult(
                withRyow.servedBy(),
                withRyow.order() != null,
                withRyow.staleReadDetected(),
                withRyow.latencyMs()
        );
        steps.add(new TraceStep("READ_WITH_RYOW", resWith.servedBy(),
                "Write fence pinned userId=" + req.userId() + " to " + resWith.servedBy() + " (fresh hit!)",
                resWith.latencyMs(), resWith.found() ? "STICKY_HIT" : "MISS"));

        // Active config result (record real metric for the user's configured policy)
        boolean activeRyow = state.getConfig().readYourWritesEnabled();
        ImmediateReadResult activeRead = activeRyow ? resWith : resWithout;
        state.recordTargetedRead(activeRead.servedBy(), activeRyow, activeRead.staleReadDetected(), activeRead.latencyMs());

        // 3) Poll replica-0 until the async replication task lands
        long waitStart = System.currentTimeMillis();
        long deadline = waitStart + lagMs + 1500L;
        boolean caughtUp = false;
        while (System.currentTimeMillis() < deadline) {
            Optional<OrderRecord> replicated = orderService.findOneOnReplica(orderId);
            if (replicated.isPresent()) {
                caughtUp = true;
                break;
            }
            try {
                Thread.sleep(40L);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        long catchUpMs = System.currentTimeMillis() - waitStart;
        steps.add(new TraceStep("REPLICA_SYNC", ShardDataSourceConfig.REPLICA_ID,
                caughtUp
                        ? "replica-0 caught up with " + orderId + " after " + catchUpMs + "ms"
                        : "replica-0 still lagging after " + catchUpMs + "ms",
                (double) catchUpMs, caughtUp ? "SYNCED" : "LAGGING"));

        String summary = (resWithout.staleReadDetected() && resWith.found())
                ? "Verified! Without RYOW, replica-0 returned a stale miss; with RYOW, the router pinned userId="
                    + req.userId() + " to " + created.targetShard() + " for a fresh hit. Replica caught up in " + catchUpMs + "ms."
                : "Write landed on " + created.targetShard() + " and replica caught up in " + catchUpMs + "ms.";

        return new ReplicationLagTestResponse(
                orderId,
                req.userId(),
                region,
                created.targetShard(),
                lagMs,
                activeRyow,
                resWithout,
                resWith,
                activeRead,
                caughtUp,
                catchUpMs,
                steps,
                summary
        );
    }

    private List<SyntheticSample> generateSamples(int count, String pattern) {
        List<SyntheticSample> list = new ArrayList<>(count);
        int baseSeq = seq.addAndGet(count);
        ThreadLocalRandom rng = ThreadLocalRandom.current();

        for (int i = 0; i < count; i++) {
            String orderId = "SKW-" + (baseSeq + i);
            long userId;
            String region;
            switch (pattern) {
                case "HOT_USER_RANGE" -> {
                    // 85% clustered in range >= 2000 (hammering shard-2 under RANGE_BASED)
                    if (rng.nextInt(100) < 85) {
                        userId = 2000L + rng.nextInt(1, 500);
                    } else {
                        userId = rng.nextInt(100, 1999);
                    }
                    region = ALL_REGIONS[rng.nextInt(ALL_REGIONS.length)];
                }
                case "APAC_SPIKE" -> {
                    // 85% APAC traffic (hammering shard-2 under GEO_DIRECTORY)
                    userId = rng.nextLong(1, 5000);
                    int roll = rng.nextInt(100);
                    if (roll < 85) {
                        region = "APAC";
                    } else if (roll < 93) {
                        region = "US";
                    } else {
                        region = "EU";
                    }
                }
                default -> {
                    // UNIFORM traffic across user IDs and regions
                    userId = rng.nextLong(100, 3100);
                    region = ALL_REGIONS[i % ALL_REGIONS.length];
                }
            }
            BigDecimal amount = BigDecimal.valueOf(rng.nextDouble(12.0, 480.0))
                    .setScale(2, RoundingMode.HALF_UP);
            list.add(new SyntheticSample(orderId, userId, region, amount));
        }
        return list;
    }

    private static Map<String, Long> initShardMap() {
        Map<String, Long> map = new LinkedHashMap<>();
        for (String s : ShardDataSourceConfig.PRIMARY_SHARDS) {
            map.put(s, 0L);
        }
        return map;
    }

    private static String findHottestShard(Map<String, Long> counts) {
        return counts.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse("shard-0");
    }

    private static String buildSkewSummary(
            ShardingStrategy strategy,
            String pattern,
            String hotShard,
            double skewRatio,
            Map<String, Long> counts
    ) {
        if (skewRatio >= 2.0) {
            return String.format("%s suffered severe hot-shard skew under %s (ratio %.2fx on %s: %s).",
                    strategy, pattern, skewRatio, hotShard, counts);
        }
        return String.format("%s stayed well-balanced under %s (skew ratio %.2fx: %s).",
                strategy, pattern, skewRatio, counts);
    }

    private record SyntheticSample(String orderId, long userId, String region, BigDecimal amount) {
    }
}
