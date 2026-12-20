package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.MetricsResponse;
import com.systemdesign.caching.service.MetricsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/cache/metrics")
public class MetricsController {

    private final MetricsService metricsService;

    public MetricsController(MetricsService metricsService) {
        this.metricsService = metricsService;
    }

    @GetMapping
    public MetricsResponse snapshot() {
        return metricsService.getMetrics();
    }

    @PostMapping("/reset")
    public Map<String, Object> clear() {
        metricsService.reset();
        return Map.of("reset", true);
    }
}
