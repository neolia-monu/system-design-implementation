package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.ApiTraceResponse;
import com.systemdesign.caching.dto.BenchmarkRequest;
import com.systemdesign.caching.dto.BenchmarkResponse;
import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.PenetrationRequest;
import com.systemdesign.caching.dto.PenetrationResponse;
import com.systemdesign.caching.dto.ProductDto;
import com.systemdesign.caching.dto.StampedeRequest;
import com.systemdesign.caching.dto.StampedeResponse;
import com.systemdesign.caching.model.CacheStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class ExperimentService {

    private final CachingService cachingService;
    private final RedisCacheService redisCacheService;
    private final CacheConfigService configService;
    private final MetricsService metricsService;

    public ExperimentService(CachingService cachingService,
                             RedisCacheService redisCacheService,
                             CacheConfigService configService,
                             MetricsService metricsService) {
        this.cachingService = cachingService;
        this.redisCacheService = redisCacheService;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    public StampedeResponse runStampede(StampedeRequest request) {
        long productId = (request != null && request.productId() != null) ? request.productId() : 1L;
        int requestedConcurrency = (request != null && request.concurrency() != null) ? request.concurrency() : 12;
        int concurrency = clamp(requestedConcurrency, 2, 50);

        CacheConfigDto config = configService.getConfig();
        boolean protectionEnabled = config.stampedeProtection();
        String key = RedisCacheService.productKey(productId);

        // Force a cold key so every concurrent thread starts from a miss
        redisCacheService.delete(key);
        metricsService.recordCommand("SYSTEM",
                "EXPERIMENT STAMPEDE start id=" + productId + " concurrency=" + concurrency + " protection=" + protectionEnabled,
                "COLD_KEY", 0.0);

        AtomicInteger dbQueries = new AtomicInteger();
        AtomicInteger cacheHits = new AtomicInteger();
        AtomicInteger coalesced = new AtomicInteger();

        CountDownLatch readyLatch = new CountDownLatch(concurrency);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<Double>> futures = new ArrayList<>(concurrency);

        ExecutorService pool = Executors.newFixedThreadPool(concurrency);
        try {
            for (int i = 0; i < concurrency; i++) {
                futures.add(pool.submit(() -> {
                    readyLatch.countDown();
                    try {
                        startGate.await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException ex) {
                        Thread.currentThread().interrupt();
                    }
                    ApiTraceResponse<ProductDto> response = cachingService.getProductByIdInternal(productId, false, protectionEnabled);
                    if (response.trace().dbQueried()) {
                        dbQueries.incrementAndGet();
                    }
                    if (response.trace().cacheStatus() == CacheStatus.HIT) {
                        cacheHits.incrementAndGet();
                    } else if (response.trace().cacheStatus() == CacheStatus.STAMPEDE_COALESCED) {
                        coalesced.incrementAndGet();
                    }
                    return response.trace().totalLatencyMs();
                }));
            }

            try {
                readyLatch.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            }
            startGate.countDown();

            double sum = 0.0;
            double max = 0.0;
            for (Future<Double> future : futures) {
                try {
                    double latency = future.get(30, TimeUnit.SECONDS);
                    sum += latency;
                    if (latency > max) {
                        max = latency;
                    }
                } catch (Exception ex) {
                    // Record timeout/failure gracefully without crashing the whole experiment
                }
            }

            double avgMs = MetricsService.round2(sum / concurrency);
            double maxMs = MetricsService.round2(max);
            String explanation;
            if (!config.cacheEnabled()) {
                explanation = "Caching is currently disabled globally, so all " + dbQueries.get()
                        + " concurrent requests hit PostgreSQL directly.";
            } else if (protectionEnabled) {
                explanation = "Mutex coalescing prevented a thundering herd: only " + dbQueries.get()
                        + " thread(s) queried PostgreSQL while " + coalesced.get()
                        + " waiting request(s) reused the freshly populated Redis value (STAMPEDE_COALESCED).";
            } else {
                explanation = "Without stampede protection, " + dbQueries.get() + " of " + concurrency
                        + " concurrent threads saw a cold cache and hammered PostgreSQL simultaneously."
                        + " Enable stampedeProtection to collapse them into 1 DB query.";
            }

            return new StampedeResponse(
                    productId,
                    concurrency,
                    protectionEnabled,
                    dbQueries.get(),
                    cacheHits.get(),
                    coalesced.get(),
                    avgMs,
                    maxMs,
                    explanation
            );
        } finally {
            pool.shutdownNow();
        }
    }

    public PenetrationResponse runPenetration(PenetrationRequest request) {
        long missingId = (request != null && request.missingId() != null) ? request.missingId() : 99999L;
        int requestedCount = (request != null && request.requests() != null) ? request.requests() : 8;
        int totalRequests = clamp(requestedCount, 2, 30);

        CacheConfigDto config = configService.getConfig();
        boolean nullCachingEnabled = config.nullCachingEnabled();
        String key = RedisCacheService.productKey(missingId);

        // Clear sentinel first so every run is reproducible
        redisCacheService.delete(key);
        metricsService.recordCommand("SYSTEM",
                "EXPERIMENT PENETRATION start missingId=" + missingId + " requests=" + totalRequests + " nullCaching=" + nullCachingEnabled,
                "CLEARED", 0.0);

        int dbQueries = 0;
        int nullHits = 0;
        double sumLatency = 0.0;

        for (int i = 0; i < totalRequests; i++) {
            ApiTraceResponse<ProductDto> response = cachingService.getProductByIdInternal(missingId, false, config.stampedeProtection());
            if (response.trace().dbQueried()) {
                dbQueries++;
            }
            if (response.trace().cacheStatus() == CacheStatus.NULL_HIT) {
                nullHits++;
            }
            sumLatency += response.trace().totalLatencyMs();
        }

        double avgMs = MetricsService.round2(sumLatency / totalRequests);
        String explanation;
        if (!config.cacheEnabled()) {
            explanation = "Caching is disabled globally, so all " + dbQueries
                    + " lookups for missing id=" + missingId + " hit PostgreSQL.";
        } else if (nullCachingEnabled) {
            explanation = "Null caching blocked penetration: only " + dbQueries
                    + " query hit PostgreSQL and cached __NULL__; the remaining " + nullHits
                    + " requests returned NULL_HIT straight from Redis.";
        } else {
            explanation = "Without null caching, all " + dbQueries
                    + " lookups for nonexistent id=" + missingId + " bypassed Redis and hit PostgreSQL."
                    + " Enable nullCachingEnabled to store a short-lived __NULL__ sentinel.";
        }

        return new PenetrationResponse(
                missingId,
                totalRequests,
                nullCachingEnabled,
                dbQueries,
                nullHits,
                avgMs,
                explanation
        );
    }

    public BenchmarkResponse runBenchmark(BenchmarkRequest request) {
        long productId = (request != null && request.productId() != null) ? request.productId() : 1L;
        int requestedIterations = (request != null && request.iterations() != null) ? request.iterations() : 10;
        int iterations = clamp(requestedIterations, 3, 25);

        CacheConfigDto config = configService.getConfig();
        String key = RedisCacheService.productKey(productId);

        // Ensure key is warmed in Redis first
        if (redisCacheService.getRaw(key).isEmpty()) {
            ProductDto warmed = cachingService.readDirectFromDb(productId);
            if (warmed != null) {
                redisCacheService.setJson(key, warmed, config.ttlSeconds());
            }
        }

        List<Double> dbLatencies = new ArrayList<>(iterations);
        List<Double> cacheLatencies = new ArrayList<>(iterations);
        double dbSum = 0.0;
        double cacheSum = 0.0;

        for (int i = 0; i < iterations; i++) {
            long start = System.nanoTime();
            cachingService.readDirectFromDb(productId);
            double ms = RedisCacheService.elapsedMs(start);
            dbLatencies.add(ms);
            dbSum += ms;
        }

        for (int i = 0; i < iterations; i++) {
            double[] redisMs = new double[1];
            redisCacheService.getRawWithTiming(key, redisMs);
            double ms = MetricsService.round2(redisMs[0]);
            cacheLatencies.add(ms);
            cacheSum += ms;
        }

        double dbAvgMs = MetricsService.round2(dbSum / iterations);
        double cacheAvgMs = MetricsService.round2(cacheSum / iterations);
        double speedupFactor = cacheAvgMs <= 0.0 ? dbAvgMs : MetricsService.round1(dbAvgMs / cacheAvgMs);

        metricsService.recordCommand("SYSTEM",
                "EXPERIMENT BENCHMARK id=" + productId + " iterations=" + iterations,
                "DB=" + dbAvgMs + "ms vs Cache=" + cacheAvgMs + "ms (" + speedupFactor + "x)", 0.0);

        return new BenchmarkResponse(
                productId,
                iterations,
                dbAvgMs,
                cacheAvgMs,
                speedupFactor,
                dbLatencies,
                cacheLatencies
        );
    }

    private int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }
}
