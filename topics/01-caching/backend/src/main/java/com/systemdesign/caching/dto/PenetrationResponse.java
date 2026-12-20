package com.systemdesign.caching.dto;

public record PenetrationResponse(
        long missingId,
        int totalRequests,
        boolean nullCachingEnabled,
        int dbQueriesExecuted,
        int nullCacheHits,
        double avgLatencyMs,
        String explanation
) {
}
