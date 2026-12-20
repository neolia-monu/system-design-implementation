package com.systemdesign.caching.dto;

public record CacheConfigDto(
        boolean cacheEnabled,
        String strategy,
        int ttlSeconds,
        int simulatedDbLatencyMs,
        String evictionPolicy,
        int maxMemoryMb,
        boolean stampedeProtection,
        boolean nullCachingEnabled,
        int writeBehindDelayMs
) {
    public static CacheConfigDto defaultConfig() {
        return new CacheConfigDto(
                true,
                "CACHE_ASIDE",
                30,
                250,
                "allkeys-lru",
                64,
                false,
                false,
                1500
        );
    }
}
