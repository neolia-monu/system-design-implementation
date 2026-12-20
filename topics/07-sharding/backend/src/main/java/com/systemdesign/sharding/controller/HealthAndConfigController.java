package com.systemdesign.sharding.controller;

import com.systemdesign.sharding.model.HealthResponse;
import com.systemdesign.sharding.model.LabConfig;
import com.systemdesign.sharding.model.MetricsResponse;
import com.systemdesign.sharding.service.LabStateService;
import com.systemdesign.sharding.service.OrderShardingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthAndConfigController {

    private final OrderShardingService orderService;
    private final LabStateService state;

    public HealthAndConfigController(OrderShardingService orderService, LabStateService state) {
        this.orderService = orderService;
        this.state = state;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return orderService.checkHealth();
    }

    @GetMapping("/config")
    public LabConfig getConfig() {
        return state.getConfig();
    }

    @PutMapping("/config")
    public LabConfig updateConfig(@Valid @RequestBody LabConfig request) {
        LabConfig updated = state.updateConfig(request);
        state.logQuery(
                "CONFIG",
                "router",
                "UPDATE lab_config SET strategy='" + updated.strategy()
                        + "', lag_ms=" + updated.replicationLagMs()
                        + ", read_from_replica=" + updated.readFromReplica()
                        + ", ryow=" + updated.readYourWritesEnabled(),
                "Updated routing and replication policy",
                0.0,
                "OK"
        );
        return updated;
    }

    @GetMapping("/metrics")
    public MetricsResponse getMetrics() {
        return state.getMetrics();
    }

    @PostMapping("/metrics/reset")
    public Map<String, Object> resetMetrics() {
        state.resetMetrics();
        return Map.of("reset", true, "timestamp", Instant.now());
    }
}
