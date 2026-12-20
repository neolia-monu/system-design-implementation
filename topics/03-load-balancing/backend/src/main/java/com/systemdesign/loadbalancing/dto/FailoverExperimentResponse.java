package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.CircuitState;

import java.util.List;
import java.util.Map;

public record FailoverExperimentResponse(
        String downNodeId,
        int requestCount,
        boolean restoredAfter,
        boolean circuitBreakerTripped,
        CircuitState circuitStateBefore,
        CircuitState circuitStateDuring,
        CircuitState circuitStateAfter,
        Map<String, Long> beforeDistribution,
        Map<String, Long> duringDistribution,
        int failedDuring,
        int failoverRetries,
        double avgLatencyBeforeMs,
        double avgLatencyDuringMs,
        String summary,
        List<EventPoint> events
) {
    public record EventPoint(
            int index,
            String selectedNode,
            int statusCode,
            long latencyMs,
            int retries,
            CircuitState circuitState,
            boolean fallbackUsed
    ) {}
}
