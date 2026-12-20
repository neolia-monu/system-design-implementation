package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;

public record LabConfigDto(
        LoadBalancingAlgorithm algorithm,
        boolean activeHealthChecks,
        long healthCheckIntervalMs,
        boolean circuitBreakerEnabled,
        boolean stickySessionsEnabled
) {}
