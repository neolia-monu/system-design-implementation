package com.systemdesign.sharding.model;

import java.util.List;
import java.util.Map;

public record SkewTestResponse(
        String activeStrategy,
        String pattern,
        int ordersInserted,
        Map<String, Long> activeDistribution,
        double activeSkewRatio,
        double activeStdDev,
        String hotShard,
        List<StrategyComparison> strategyComparisons,
        double durationMs,
        String summary
) {
    public record StrategyComparison(
            String strategy,
            Map<String, Long> counts,
            double skewRatio,
            double stdDev,
            String hottestShard
    ) {
    }
}
