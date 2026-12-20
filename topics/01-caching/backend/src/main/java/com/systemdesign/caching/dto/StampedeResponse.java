package com.systemdesign.caching.dto;

public record StampedeResponse(
        long productId,
        int concurrency,
        boolean stampedeProtectionEnabled,
        int dbQueriesExecuted,
        int cacheHits,
        int coalescedRequests,
        double avgLatencyMs,
        double maxLatencyMs,
        String explanation
) {
}
