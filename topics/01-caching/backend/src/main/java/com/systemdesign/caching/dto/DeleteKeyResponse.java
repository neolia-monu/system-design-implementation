package com.systemdesign.caching.dto;

public record DeleteKeyResponse(
        boolean deleted,
        String key
) {
}
