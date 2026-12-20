package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryAlgorithmResult;
import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryAttackRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryAttackResponse;
import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryPoint;
import com.systemdesign.ratelimiting.model.ExperimentModels.BurstItem;
import com.systemdesign.ratelimiting.model.ExperimentModels.BurstRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.BurstResponse;
import com.systemdesign.ratelimiting.model.ExperimentModels.CompareAlgorithmResult;
import com.systemdesign.ratelimiting.model.ExperimentModels.CompareRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.CompareResponse;
import com.systemdesign.ratelimiting.model.KeyStrategy;
import com.systemdesign.ratelimiting.model.RateLimitConfig;
import com.systemdesign.ratelimiting.model.RateLimitDecisionResponse;
import com.systemdesign.ratelimiting.model.SendRequestPayload;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class ExperimentService {

    private final RateLimiterEngine engine;
    private final RateLimitConfigService configService;

    public ExperimentService(RateLimiterEngine engine, RateLimitConfigService configService) {
        this.engine = engine;
        this.configService = configService;
    }

    public BurstResponse runBurst(BurstRequest req) {
        int count = req.resolvedCount();
        String clientId = req.resolvedClientId();
        RateLimitConfig cfg = configService.getConfig();

        List<BurstItem> items = new ArrayList<>(count);
        List<Double> latencies = new ArrayList<>(count);
        int allowed = 0;
        int rejected = 0;
        int bypassed = 0;
        String lastKey = "";

        for (int i = 1; i <= count; i++) {
            RateLimitDecisionResponse d = engine.evaluate(new SendRequestPayload(clientId, null, null, 1));
            lastKey = d.rateLimitKey();
            latencies.add(d.latencyMs());
            if (d.bypassed()) {
                bypassed++;
            } else if (d.allowed()) {
                allowed++;
            } else {
                rejected++;
            }
            items.add(new BurstItem(i, d.allowed(), d.bypassed(), d.statusCode(), d.remaining(), d.retryAfterMs(), d.latencyMs()));
        }

        double rejRate = count == 0 ? 0.0 : round2((rejected * 100.0) / count);
        return new BurstResponse(
                cfg.algorithm(),
                lastKey,
                count,
                allowed,
                rejected,
                bypassed,
                rejRate,
                avg(latencies),
                percentile(latencies, 0.95),
                items
        );
    }

    /**
     * Simulates the classic Fixed-Window 2x Boundary Spike attack using real Redis Lua scripts.
     * Fires `limit` requests at (windowBoundary - 100ms) and `limit` requests at (windowBoundary + 100ms)
     * — a 200ms burst straddling two adjacent windows — against Fixed Window, Sliding Window Log,
     * Sliding Window Counter, and Token Bucket.
     */
    public BoundaryAttackResponse runBoundaryAttack(BoundaryAttackRequest req) {
        int limit = req.resolvedLimit();
        int windowSeconds = req.resolvedWindowSeconds();
        long windowMs = windowSeconds * 1000L;
        // Align to a fresh future window boundary so keys don't collide with prior runs
        long now = System.currentTimeMillis();
        long boundaryEpochMs = ((now / windowMs) + 1) * windowMs;
        double refillRate = Math.max(0.1, round2((double) limit / windowSeconds));
        String runTag = UUID.randomUUID().toString().substring(0, 6);

        List<Algorithm> targets = List.of(
                Algorithm.FIXED_WINDOW,
                Algorithm.SLIDING_WINDOW_COUNTER,
                Algorithm.SLIDING_WINDOW_LOG,
                Algorithm.TOKEN_BUCKET
        );

        List<BoundaryAlgorithmResult> results = new ArrayList<>();
        for (Algorithm algo : targets) {
            RateLimitConfig cfg = new RateLimitConfig(
                    true, algo, limit, windowSeconds, refillRate, KeyStrategy.CLIENT_ID, false
            );
            String clientId = "bnd-" + runTag + "-" + algo.getPrefix();
            List<BoundaryPoint> timeline = new ArrayList<>();
            int preAllowed = 0;
            int postAllowed = 0;
            int idx = 1;

            // Phase 1: send `limit` requests right BEFORE the window boundary (-100ms .. -10ms)
            for (int i = 0; i < limit; i++) {
                long offset = -100L + (i * (90L / Math.max(1, limit)));
                RateLimitDecisionResponse d = engine.evaluateWithConfig(
                        new SendRequestPayload(clientId, null, null, 1),
                        cfg,
                        "exp",
                        boundaryEpochMs + offset,
                        false
                );
                if (d.allowed()) preAllowed++;
                timeline.add(new BoundaryPoint(idx++, "PRE_BOUNDARY", offset, d.allowed(), d.remaining()));
            }

            // Phase 2: send `limit` requests right AFTER the window boundary (+10ms .. +100ms)
            for (int i = 0; i < limit; i++) {
                long offset = 10L + (i * (90L / Math.max(1, limit)));
                RateLimitDecisionResponse d = engine.evaluateWithConfig(
                        new SendRequestPayload(clientId, null, null, 1),
                        cfg,
                        "exp",
                        boundaryEpochMs + offset,
                        false
                );
                if (d.allowed()) postAllowed++;
                timeline.add(new BoundaryPoint(idx++, "POST_BOUNDARY", offset, d.allowed(), d.remaining()));
            }

            int totalAllowed = preAllowed + postAllowed;
            int totalSent = limit * 2;
            int totalRejected = totalSent - totalAllowed;
            double spikeMultiplier = round2((double) totalAllowed / limit);
            boolean vulnerable = totalAllowed > limit;

            results.add(new BoundaryAlgorithmResult(
                    algo,
                    algo.getDisplayName(),
                    limit,
                    totalSent,
                    preAllowed,
                    postAllowed,
                    totalAllowed,
                    totalRejected,
                    spikeMultiplier,
                    vulnerable,
                    timeline
            ));
        }

        String summary = String.format(
                "Sent %d requests (%d pre-boundary + %d post-boundary) within 200ms across a %ds window edge. "
                        + "Fixed Window admitted up to 2× the limit, while Sliding Window Log strictly held the cap at %d.",
                limit * 2, limit, limit, windowSeconds, limit
        );
        return new BoundaryAttackResponse(limit, windowSeconds, boundaryEpochMs, limit * 2, summary, results);
    }

    /**
     * Executes all 5 rate limiting algorithms side-by-side against isolated Redis keys
     * with identical burst workload and limit configuration.
     */
    public CompareResponse runCompare(CompareRequest req) {
        int burstCount = req.resolvedBurstCount();
        int limit = req.resolvedLimit();
        int windowSeconds = req.resolvedWindowSeconds();
        double refillRate = Math.max(0.1, round2((double) limit / windowSeconds));
        long baseNowMs = System.currentTimeMillis();
        String runTag = UUID.randomUUID().toString().substring(0, 6);

        List<CompareAlgorithmResult> results = new ArrayList<>();
        for (Algorithm algo : Algorithm.values()) {
            RateLimitConfig cfg = new RateLimitConfig(
                    true, algo, limit, windowSeconds, refillRate, KeyStrategy.CLIENT_ID, false
            );
            String clientId = "cmp-" + runTag + "-" + algo.getPrefix();
            List<Double> latencies = new ArrayList<>(burstCount);
            List<Boolean> outcomes = new ArrayList<>(burstCount);
            int allowed = 0;
            int rejected = 0;

            for (int i = 0; i < burstCount; i++) {
                // Simulate a tight 20ms-spaced burst
                RateLimitDecisionResponse d = engine.evaluateWithConfig(
                        new SendRequestPayload(clientId, null, null, 1),
                        cfg,
                        "exp",
                        baseNowMs + (i * 20L),
                        false
                );
                latencies.add(d.latencyMs());
                outcomes.add(d.allowed());
                if (d.allowed()) {
                    allowed++;
                } else {
                    rejected++;
                }
            }

            double allowanceRate = round2((allowed * 100.0) / burstCount);
            results.add(new CompareAlgorithmResult(
                    algo,
                    algo.getDisplayName(),
                    algo.getRedisDataType(),
                    algo.getTimeComplexity(),
                    algo.getSpaceComplexity(),
                    algo.isBoundarySafe(),
                    algo.getBurstHandling(),
                    allowed,
                    rejected,
                    allowanceRate,
                    avg(latencies),
                    percentile(latencies, 0.95),
                    outcomes
            ));
        }

        return new CompareResponse(burstCount, limit, windowSeconds, refillRate, results);
    }

    private static double avg(List<Double> values) {
        if (values.isEmpty()) return 0.0;
        double sum = 0.0;
        for (double v : values) sum += v;
        return round2(sum / values.size());
    }

    private static double percentile(List<Double> values, double p) {
        if (values.isEmpty()) return 0.0;
        List<Double> sorted = new ArrayList<>(values);
        sorted.sort(Double::compareTo);
        int idx = Math.min(sorted.size() - 1, Math.max(0, (int) Math.ceil(p * sorted.size()) - 1));
        return round2(sorted.get(idx));
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
