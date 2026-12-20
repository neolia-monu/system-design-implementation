package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.model.MetricsModels.MetricsResponse;
import com.systemdesign.ratelimiting.service.MetricsService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/metrics")
public class MetricsController {

    private final MetricsService metricsService;

    public MetricsController(MetricsService metricsService) {
        this.metricsService = metricsService;
    }

    @GetMapping
    public ResponseEntity<MetricsResponse> getMetrics() {
        return ResponseEntity.ok(metricsService.snapshot());
    }

    @PostMapping("/reset")
    public ResponseEntity<Map<String, Object>> reset() {
        metricsService.reset();
        return ResponseEntity.ok(Map.of("reset", true));
    }
}
