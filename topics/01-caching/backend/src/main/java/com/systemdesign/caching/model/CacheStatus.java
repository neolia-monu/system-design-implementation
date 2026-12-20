package com.systemdesign.caching.model;

public enum CacheStatus {
    HIT,
    MISS,
    BYPASSED,
    NULL_HIT,
    WRITE_THROUGH,
    WRITE_BEHIND,
    WRITE_AROUND,
    INVALIDATED,
    STAMPEDE_COALESCED
}
