package com.systemdesign.caching.dto;

public record FlushCacheResponse(
        long flushedKeys
) {
}
