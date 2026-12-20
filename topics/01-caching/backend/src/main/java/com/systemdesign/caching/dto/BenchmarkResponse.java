package com.systemdesign.caching.dto;

import java.util.List;

public record BenchmarkResponse(
        long productId,
        int iterations,
        double dbAvgMs,
        double cacheAvgMs,
        double speedupFactor,
        List<Double> dbLatenciesMs,
        List<Double> cacheLatenciesMs
) {
}
