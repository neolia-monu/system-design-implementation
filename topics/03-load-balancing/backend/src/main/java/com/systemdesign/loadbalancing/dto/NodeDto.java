package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.CircuitState;

import java.time.Instant;

public record NodeDto(
        String id,
        String name,
        String host,
        int port,
        String zone,
        String baseUrl,
        int weight,
        boolean simulatedDown,
        int artificialDelayMs,
        int errorRatePercent,
        boolean containerUp,
        boolean healthy,
        CircuitState circuitState,
        int activeConnections,
        long totalRequests,
        long successfulRequests,
        long failedRequests,
        double avgLatencyMs,
        double p95LatencyMs,
        Instant lastHealthCheckAt,
        Long lastHealthLatencyMs,
        String lastHealthError
) {}
