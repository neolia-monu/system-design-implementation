package com.systemdesign.caching.dto;

import com.systemdesign.caching.model.CacheStatus;
import com.systemdesign.caching.model.CacheStrategy;

import java.time.Instant;
import java.util.List;

public record RequestTrace(
        String requestId,
        String operation,
        String cacheKey,
        CacheStatus cacheStatus,
        CacheStrategy strategy,
        double totalLatencyMs,
        double dbLatencyMs,
        double redisLatencyMs,
        boolean dbQueried,
        Long ttlRemainingSeconds,
        Instant timestamp,
        List<String> steps
) {
}
