package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.MetricsResponse;
import com.systemdesign.loadbalancing.service.HealthCheckerService;
import com.systemdesign.loadbalancing.service.MetricsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/metrics")
public class MetricsController {

    private final MetricsService metricsService;
    private final HealthCheckerService healthCheckerService;

    public MetricsController(MetricsService metricsService, HealthCheckerService healthCheckerService) {
        this.metricsService = metricsService;
        this.healthCheckerService = healthCheckerService;
    }

    @GetMapping
    public MetricsResponse getMetrics() {
        return metricsService.getMetrics();
    }

    @PostMapping("/reset")
    public Map<String, Object> reset() {
        metricsService.reset();
        healthCheckerService.checkAllNodes(false);
        return Map.of("status", "reset");
    }
}
