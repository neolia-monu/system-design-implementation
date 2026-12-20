package com.systemdesign.ratelimiting;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.MetricsModels.MetricsResponse;
import com.systemdesign.ratelimiting.service.KeyDerivationService;
import com.systemdesign.ratelimiting.service.MetricsService;
import com.systemdesign.ratelimiting.service.RateLimiterEngine;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MetricsAndDecisionLogicTest {

    @Test
    void metricsTracksAllowedRejectedBypassedAndResets() {
        MetricsService metrics = new MetricsService();
        metrics.recordDecision(Algorithm.TOKEN_BUCKET, true, false, 1.5);
        metrics.recordDecision(Algorithm.TOKEN_BUCKET, false, false, 2.5);
        metrics.recordDecision(Algorithm.FIXED_WINDOW, true, true, 0.5);
        metrics.recordCommand("EVALSHA token_bucket.lua 1", "rl:tb:{client:a}", "ALLOW", 1.2);

        MetricsResponse snap = metrics.snapshot();
        assertEquals(3, snap.totalRequests());
        assertEquals(1, snap.allowed());
        assertEquals(1, snap.rejected());
        assertEquals(1, snap.bypassed());
        assertEquals(33.33, snap.rejectionRate());
        assertEquals(1.5, snap.avgLatencyMs());
        assertEquals(1, snap.commandLog().size());
        assertEquals(3, snap.latencySeries().size());
        assertEquals(1, snap.perAlgorithmStats().get(Algorithm.TOKEN_BUCKET).allowed());
        assertEquals(1, snap.perAlgorithmStats().get(Algorithm.TOKEN_BUCKET).rejected());

        metrics.reset();
        MetricsResponse empty = metrics.snapshot();
        assertEquals(0, empty.totalRequests());
        assertEquals(0.0, empty.rejectionRate());
        assertTrue(empty.commandLog().isEmpty());
        assertTrue(empty.latencySeries().isEmpty());
    }

    @Test
    void parsesLuaResultAndStateInfoSafely() {
        List<Object> allowedRaw = List.of(1L, 7L, 10L, 0L, 1700000010L, "tokens=7.5;capacity=10");
        RateLimiterEngine.ParsedLuaResult parsed = RateLimiterEngine.parseLuaResult(allowedRaw, 5, 100L);
        assertTrue(parsed.allowed());
        assertEquals(7, parsed.remaining());
        assertEquals(10, parsed.limit());
        assertEquals(0L, parsed.retryAfterMs());
        assertEquals(7.5, parsed.bucketState().get("tokens"));
        assertEquals(10L, parsed.bucketState().get("capacity"));

        RateLimiterEngine.ParsedLuaResult malformed = RateLimiterEngine.parseLuaResult(List.of(1L), 10, 999L);
        assertFalse(malformed.allowed());
        assertEquals(0, malformed.remaining());
        assertEquals(10, malformed.limit());
        assertEquals(999L, malformed.resetEpochSeconds());
    }

    @Test
    void buildsRateLimitHeadersWithConditionalRetryAfter() {
        Map<String, String> okHeaders = RateLimiterEngine.buildHeaders(10, 4, 1700000010L, 0L);
        assertEquals("10", okHeaders.get("X-RateLimit-Limit"));
        assertEquals("4", okHeaders.get("X-RateLimit-Remaining"));
        assertEquals("1700000010", okHeaders.get("X-RateLimit-Reset"));
        assertNull(okHeaders.get("Retry-After"));

        Map<String, String> deniedHeaders = RateLimiterEngine.buildHeaders(10, -2, 1700000010L, 1250L);
        assertEquals("0", deniedHeaders.get("X-RateLimit-Remaining"));
        assertEquals("2", deniedHeaders.get("Retry-After"));
    }

    @Test
    void resolvesMultiKeyForSlidingWindowCounter() {
        RateLimiterEngine engine = new RateLimiterEngine(null, null, new KeyDerivationService(), null, null);
        List<String> keys = engine.resolveKeys(Algorithm.SLIDING_WINDOW_COUNTER, "rl:swc:{client:demo}", 10, 25_000L);
        assertEquals(2, keys.size());
        assertEquals("rl:swc:{client:demo}:2", keys.get(0));
        assertEquals("rl:swc:{client:demo}:1", keys.get(1));

        List<String> fwKeys = engine.resolveKeys(Algorithm.FIXED_WINDOW, "rl:fw:{client:demo}", 10, 25_000L);
        assertEquals(List.of("rl:fw:{client:demo}:2"), fwKeys);
    }
}
