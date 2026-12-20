package com.systemdesign.caching.dto;

public record WarmCacheResponse(
        int warmedKeys,
        double latencyMs
) {
}
