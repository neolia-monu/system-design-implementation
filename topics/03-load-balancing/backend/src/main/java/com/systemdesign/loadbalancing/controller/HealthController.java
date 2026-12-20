package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.HealthResponse;
import com.systemdesign.loadbalancing.service.MetricsService;
import com.systemdesign.loadbalancing.service.NodeRegistry;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final MetricsService metricsService;
    private final NodeRegistry nodeRegistry;

    public HealthController(MetricsService metricsService, NodeRegistry nodeRegistry) {
        this.metricsService = metricsService;
        this.nodeRegistry = nodeRegistry;
    }

    @GetMapping
    public HealthResponse health() {
        int healthy = nodeRegistry.getHealthyNodes().size();
        int total = nodeRegistry.getAllNodes().size();
        String redis = metricsService.getRedisStatus();
        String overall = healthy > 0 ? "UP" : "DEGRADED";
        return new HealthResponse(overall, redis, healthy, total, Instant.now());
    }
}
