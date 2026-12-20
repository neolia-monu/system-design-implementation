package com.systemdesign.caching.model;

import java.util.Arrays;

public enum EvictionPolicy {
    ALLKEYS_LRU("allkeys-lru"),
    ALLKEYS_LFU("allkeys-lfu"),
    VOLATILE_LRU("volatile-lru"),
    VOLATILE_TTL("volatile-ttl"),
    ALLKEYS_RANDOM("allkeys-random"),
    NOEVICTION("noeviction");

    private final String redisValue;

    EvictionPolicy(String redisValue) {
        this.redisValue = redisValue;
    }

    public String getRedisValue() {
        return redisValue;
    }

    public static EvictionPolicy fromValue(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Eviction policy must not be blank");
        }
        String normalized = value.trim().toLowerCase();
        return Arrays.stream(values())
                .filter(p -> p.redisValue.equals(normalized))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid eviction policy '" + value + "'. Valid values: allkeys-lru, allkeys-lfu, volatile-lru, volatile-ttl, allkeys-random, noeviction"
                ));
    }
}
