package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateConfigRequest(
        LoadBalancingAlgorithm algorithm,
        Boolean activeHealthChecks,
        @Min(1000) @Max(60000) Long healthCheckIntervalMs,
        Boolean circuitBreakerEnabled,
        Boolean stickySessionsEnabled
) {}
