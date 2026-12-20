package com.systemdesign.ratelimiting.model;

import java.util.List;
import java.util.Map;

public record RateLimitDecisionResponse(
        boolean allowed,
        Algorithm algorithm,
        String rateLimitKey,
        int remaining,
        int limit,
        long retryAfterMs,
        long resetEpochSeconds,
        Map<String, Object> bucketState,
        double latencyMs,
        boolean bypassed,
        int cost,
        int statusCode,
        Map<String, String> headers,
        List<TraceStep> steps,
        String timestamp
) {}
