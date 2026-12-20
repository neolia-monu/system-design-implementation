package com.systemdesign.caching.dto;

public record CacheConfigUpdateRequest(
        Boolean cacheEnabled,
        String strategy,
        Integer ttlSeconds,
        Integer simulatedDbLatencyMs,
        String evictionPolicy,
        Integer maxMemoryMb,
        Boolean stampedeProtection,
        Boolean nullCachingEnabled,
        Integer writeBehindDelayMs
) {
}
