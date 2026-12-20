package com.systemdesign.caching.dto;

public record BenchmarkRequest(
        Long productId,
        Integer iterations
) {
}
