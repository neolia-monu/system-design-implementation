package com.systemdesign.ratelimiting.model;

import java.util.List;

public record RedisKeyInfo(
        String key,
        String type,
        long ttlSeconds,
        long size,
        String valuePreview
) {
    public record RedisKeysResponse(
            int keyCount,
            String usedMemoryHuman,
            long usedMemoryBytes,
            List<RedisKeyInfo> keys
    ) {}
}
