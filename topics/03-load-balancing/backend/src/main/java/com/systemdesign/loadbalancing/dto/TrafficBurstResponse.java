package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;

import java.util.List;
import java.util.Map;

public record TrafficBurstResponse(
        LoadBalancingAlgorithm algorithm,
        String clientIpMode,
        String fixedClientIp,
        int totalRequests,
        int succeeded,
        int failed,
        int totalRetries,
        double avgLatencyMs,
        double p95LatencyMs,
        long elapsedMs,
        Map<String, Long> distribution,
        Map<String, Double> distributionPercent,
        List<TimelinePoint> timeline
) {
    public record TimelinePoint(
            int index,
            String nodeId,
            String clientIp,
            int statusCode,
            long latencyMs,
            int retries,
            boolean stickyHit
    ) {}
}
