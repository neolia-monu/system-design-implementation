package com.systemdesign.loadbalancing.dto;

import java.time.Instant;

public record HealthResponse(
        String status,
        String redis,
        int healthyNodes,
        int totalNodes,
        Instant timestamp
) {}
