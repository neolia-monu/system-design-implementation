package com.systemdesign.caching.dto;

public record StampedeRequest(
        Long productId,
        Integer concurrency
) {
}
