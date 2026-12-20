package com.systemdesign.caching.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record CacheKeyInfo(
        String key,
        String type,
        long ttlSeconds,
        long sizeBytes,
        String valuePreview,
        @JsonProperty("isNullSentinel") boolean isNullSentinel
) {
}
