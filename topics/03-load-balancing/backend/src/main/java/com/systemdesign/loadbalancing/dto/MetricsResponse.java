package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;

import java.util.List;
import java.util.Map;

public record MetricsResponse(
        LoadBalancingAlgorithm algorithm,
        long totalRequests,
        long successfulRequests,
        long failedRequests,
        long totalRetries,
        long stickyHits,
        double errorRatePercent,
        double avgLatencyMs,
        double p95LatencyMs,
        int openCircuitCount,
        int healthyNodeCount,
        int totalNodeCount,
        Map<String, Long> distribution,
        List<NodeDto> nodes,
        List<LogEventDto> recentLogs
) {}
