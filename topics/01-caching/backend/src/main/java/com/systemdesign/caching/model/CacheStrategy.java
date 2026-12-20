package com.systemdesign.caching.model;

public enum CacheStrategy {
    CACHE_ASIDE,
    READ_THROUGH,
    WRITE_THROUGH,
    WRITE_BEHIND,
    WRITE_AROUND;

    public static CacheStrategy fromString(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Cache strategy must not be blank");
        }
        try {
            return CacheStrategy.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(
                    "Invalid cache strategy '" + value + "'. Valid values: CACHE_ASIDE, READ_THROUGH, WRITE_THROUGH, WRITE_BEHIND, WRITE_AROUND"
            );
        }
    }
}
