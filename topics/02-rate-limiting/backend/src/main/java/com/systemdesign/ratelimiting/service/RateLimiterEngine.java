package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.RateLimitConfig;
import com.systemdesign.ratelimiting.model.RateLimitDecisionResponse;
import com.systemdesign.ratelimiting.model.SendRequestPayload;
import com.systemdesign.ratelimiting.model.TraceStep;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class RateLimiterEngine {

    private final StringRedisTemplate redisTemplate;
    private final LuaScriptCatalog scriptCatalog;
    private final KeyDerivationService keyDerivationService;
    private final RateLimitConfigService configService;
    private final MetricsService metricsService;
    private final AtomicLong requestSeq = new AtomicLong(0);

    public RateLimiterEngine(
            StringRedisTemplate redisTemplate,
            LuaScriptCatalog scriptCatalog,
            KeyDerivationService keyDerivationService,
            RateLimitConfigService configService,
            MetricsService metricsService
    ) {
        this.redisTemplate = redisTemplate;
        this.scriptCatalog = scriptCatalog;
        this.keyDerivationService = keyDerivationService;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    public RateLimitDecisionResponse evaluate(SendRequestPayload payload) {
        RateLimitConfig cfg = configService.getConfig();
        return evaluateWithConfig(payload, cfg, "rl", System.currentTimeMillis(), true);
    }

    public RateLimitDecisionResponse evaluateWithConfig(
            SendRequestPayload payload,
            RateLimitConfig cfg,
            String namespace,
            long nowMs,
            boolean recordMetrics
    ) {
        long startNs = System.nanoTime();
        List<TraceStep> steps = new ArrayList<>();
        int cost = payload.resolvedCost();
        String identity = keyDerivationService.deriveIdentity(cfg.keyStrategy(), payload);
        String baseKey = keyDerivationService.buildBaseKey(namespace, cfg.algorithm(), cfg.keyStrategy(), identity);

        steps.add(new TraceStep(
                "KEY_DERIVATION",
                String.format("Derived key %s using %s", baseKey, cfg.keyStrategy()),
                "OK",
                elapsedMs(startNs)
        ));

        if (!cfg.enabled()) {
            long resetEpoch = (nowMs / 1000L) + cfg.windowSeconds();
            Map<String, String> headers = buildHeaders(cfg.capacity(), cfg.capacity(), resetEpoch, 0L);
            double latency = elapsedMs(startNs);
            steps.add(new TraceStep("BYPASS", "Rate limiter is turned OFF globally — allowing request", "BYPASS", latency));
            if (recordMetrics) {
                metricsService.recordDecision(cfg.algorithm(), true, true, latency);
            }
            return new RateLimitDecisionResponse(
                    true, cfg.algorithm(), baseKey, cfg.capacity(), cfg.capacity(),
                    0L, resetEpoch, Map.of("bypassReason", "LIMITER_DISABLED"),
                    latency, true, cost, 200, headers, steps, Instant.now().toString()
            );
        }

        try {
            long luaStartNs = System.nanoTime();
            List<String> keys = resolveKeys(cfg.algorithm(), baseKey, cfg.windowSeconds(), nowMs);
            Object[] args = resolveArgs(cfg, nowMs, cost);
            DefaultRedisScript<List> script = scriptCatalog.getScript(cfg.algorithm());

            String displayKey = keys.getFirst();
            List<?> rawResult = redisTemplate.execute(script, keys, args);
            double luaMs = elapsedMs(luaStartNs);

            ParsedLuaResult parsed = parseLuaResult(rawResult, cfg.capacity(), (nowMs / 1000L) + cfg.windowSeconds());
            boolean allowed = parsed.allowed();
            int statusCode = allowed ? 200 : 429;
            Map<String, String> headers = buildHeaders(parsed.limit(), parsed.remaining(), parsed.resetEpochSeconds(), parsed.retryAfterMs());

            String shaShort = scriptCatalog.getMetadata(cfg.algorithm()).sha1().substring(0, 8);
            steps.add(new TraceStep(
                    "REDIS_LUA_EXEC",
                    String.format("EVALSHA %s on %s (%s) -> allowed=%s, remaining=%d/%d",
                            shaShort, displayKey, cfg.algorithm().getRedisDataType(), allowed, parsed.remaining(), parsed.limit()),
                    allowed ? "ALLOW" : "DENY",
                    luaMs
            ));

            steps.add(new TraceStep(
                    "HTTP_RESPONSE",
                    allowed
                            ? String.format("200 OK · X-RateLimit-Remaining=%d", parsed.remaining())
                            : String.format("429 Too Many Requests · Retry-After=%ss (%dms)", headers.get("Retry-After"), parsed.retryAfterMs()),
                    allowed ? "ALLOW" : "DENY",
                    elapsedMs(startNs)
            ));

            double totalLatency = elapsedMs(startNs);
            if (recordMetrics) {
                metricsService.recordDecision(cfg.algorithm(), allowed, false, totalLatency);
                metricsService.recordCommand(
                        "EVALSHA " + cfg.algorithm().getScriptFile() + " " + keys.size(),
                        displayKey,
                        allowed ? "ALLOW (rem=" + parsed.remaining() + ")" : "429 DENY (retry=" + parsed.retryAfterMs() + "ms)",
                        luaMs
                );
            }

            return new RateLimitDecisionResponse(
                    allowed,
                    cfg.algorithm(),
                    displayKey,
                    parsed.remaining(),
                    parsed.limit(),
                    parsed.retryAfterMs(),
                    parsed.resetEpochSeconds(),
                    parsed.bucketState(),
                    totalLatency,
                    false,
                    cost,
                    statusCode,
                    headers,
                    steps,
                    Instant.now().toString()
            );
        } catch (Exception ex) {
            double totalLatency = elapsedMs(startNs);
            long resetEpoch = (nowMs / 1000L) + cfg.windowSeconds();
            if (cfg.failOpen()) {
                Map<String, String> headers = buildHeaders(cfg.capacity(), cfg.capacity(), resetEpoch, 0L);
                steps.add(new TraceStep("REDIS_ERROR_FAIL_OPEN", "Redis unavailable (" + ex.getMessage() + ") — failing OPEN", "BYPASS", totalLatency));
                if (recordMetrics) {
                    metricsService.recordDecision(cfg.algorithm(), true, true, totalLatency);
                    metricsService.recordCommand("EVALSHA " + cfg.algorithm().getScriptFile(), baseKey, "FAIL_OPEN: " + ex.getClass().getSimpleName(), totalLatency);
                }
                return new RateLimitDecisionResponse(
                        true, cfg.algorithm(), baseKey, cfg.capacity(), cfg.capacity(),
                        0L, resetEpoch, Map.of("failMode", "FAIL_OPEN", "error", String.valueOf(ex.getMessage())),
                        totalLatency, true, cost, 200, headers, steps, Instant.now().toString()
                );
            } else {
                long retryMs = cfg.windowSeconds() * 1000L;
                Map<String, String> headers = buildHeaders(cfg.capacity(), 0, resetEpoch, retryMs);
                steps.add(new TraceStep("REDIS_ERROR_FAIL_CLOSED", "Redis unavailable (" + ex.getMessage() + ") — failing CLOSED (429)", "DENY", totalLatency));
                if (recordMetrics) {
                    metricsService.recordDecision(cfg.algorithm(), false, false, totalLatency);
                    metricsService.recordCommand("EVALSHA " + cfg.algorithm().getScriptFile(), baseKey, "FAIL_CLOSED: " + ex.getClass().getSimpleName(), totalLatency);
                }
                return new RateLimitDecisionResponse(
                        false, cfg.algorithm(), baseKey, 0, cfg.capacity(),
                        retryMs, resetEpoch, Map.of("failMode", "FAIL_CLOSED", "error", String.valueOf(ex.getMessage())),
                        totalLatency, false, cost, 429, headers, steps, Instant.now().toString()
                );
            }
        }
    }

    public List<String> resolveKeys(Algorithm algorithm, String baseKey, int windowSeconds, long nowMs) {
        long windowMs = Math.max(1000L, windowSeconds * 1000L);
        long windowId = Math.floorDiv(nowMs, windowMs);
        return switch (algorithm) {
            case FIXED_WINDOW -> Collections.singletonList(keyDerivationService.buildWindowedKey(baseKey, windowId));
            case SLIDING_WINDOW_COUNTER -> List.of(
                    keyDerivationService.buildWindowedKey(baseKey, windowId),
                    keyDerivationService.buildWindowedKey(baseKey, windowId - 1)
            );
            default -> Collections.singletonList(baseKey);
        };
    }

    private Object[] resolveArgs(RateLimitConfig cfg, long nowMs, int cost) {
        String windowMs = String.valueOf(Math.max(1000L, cfg.windowSeconds() * 1000L));
        return switch (cfg.algorithm()) {
            case TOKEN_BUCKET, LEAKY_BUCKET -> new String[]{
                    String.valueOf(cfg.capacity()),
                    String.valueOf(cfg.refillRatePerSecond()),
                    String.valueOf(nowMs),
                    String.valueOf(cost)
            };
            case FIXED_WINDOW, SLIDING_WINDOW_COUNTER -> new String[]{
                    String.valueOf(cfg.capacity()),
                    windowMs,
                    String.valueOf(nowMs),
                    String.valueOf(cost)
            };
            case SLIDING_WINDOW_LOG -> new String[]{
                    String.valueOf(cfg.capacity()),
                    windowMs,
                    String.valueOf(nowMs),
                    String.valueOf(cost),
                    String.valueOf(requestSeq.incrementAndGet())
            };
        };
    }

    public static Map<String, String> buildHeaders(int limit, int remaining, long resetEpochSeconds, long retryAfterMs) {
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("X-RateLimit-Limit", String.valueOf(limit));
        headers.put("X-RateLimit-Remaining", String.valueOf(Math.max(0, remaining)));
        headers.put("X-RateLimit-Reset", String.valueOf(resetEpochSeconds));
        if (retryAfterMs > 0) {
            long retrySeconds = Math.max(1L, (long) Math.ceil(retryAfterMs / 1000.0));
            headers.put("Retry-After", String.valueOf(retrySeconds));
        }
        return headers;
    }

    public static ParsedLuaResult parseLuaResult(List<?> raw, int fallbackLimit, long fallbackReset) {
        if (raw == null || raw.size() < 5) {
            return new ParsedLuaResult(false, 0, fallbackLimit, 1000L, fallbackReset, Map.of());
        }
        boolean allowed = parseLong(raw.get(0), 0) == 1L;
        int remaining = (int) Math.max(0, parseLong(raw.get(1), 0));
        int limit = (int) Math.max(1, parseLong(raw.get(2), fallbackLimit));
        long retryAfterMs = Math.max(0L, parseLong(raw.get(3), 0));
        long resetEpoch = parseLong(raw.get(4), fallbackReset);
        String stateRaw = raw.size() >= 6 && raw.get(5) != null ? String.valueOf(raw.get(5)) : "";
        Map<String, Object> state = parseStateInfo(stateRaw);
        return new ParsedLuaResult(allowed, remaining, limit, retryAfterMs, resetEpoch, state);
    }

    public static Map<String, Object> parseStateInfo(String raw) {
        Map<String, Object> map = new LinkedHashMap<>();
        if (raw == null || raw.isBlank()) {
            return map;
        }
        for (String pair : raw.split(";")) {
            int idx = pair.indexOf('=');
            if (idx <= 0 || idx >= pair.length() - 1) continue;
            String k = pair.substring(0, idx).trim();
            String v = pair.substring(idx + 1).trim();
            try {
                if (v.contains(".")) {
                    map.put(k, Double.parseDouble(v));
                } else {
                    map.put(k, Long.parseLong(v));
                }
            } catch (NumberFormatException e) {
                map.put(k, v);
            }
        }
        return map;
    }

    private static long parseLong(Object value, long fallback) {
        if (value == null) return fallback;
        if (value instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static double elapsedMs(long startNs) {
        double ms = (System.nanoTime() - startNs) / 1_000_000.0;
        return Math.round(ms * 100.0) / 100.0;
    }

    public record ParsedLuaResult(
            boolean allowed,
            int remaining,
            int limit,
            long retryAfterMs,
            long resetEpochSeconds,
            Map<String, Object> bucketState
    ) {}
}
