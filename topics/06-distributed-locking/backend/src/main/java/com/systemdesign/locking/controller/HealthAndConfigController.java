package com.systemdesign.locking.controller;

import com.systemdesign.locking.dto.ApiDtos.HealthResponse;
import com.systemdesign.locking.dto.ApiDtos.LockConfigDto;
import com.systemdesign.locking.dto.ApiDtos.MetricsResponse;
import com.systemdesign.locking.dto.ApiDtos.NodeHealthStatus;
import com.systemdesign.locking.dto.ApiDtos.NodePartitionRequest;
import com.systemdesign.locking.dto.ApiDtos.NodesResponse;
import com.systemdesign.locking.dto.ApiDtos.UpdateConfigRequest;
import com.systemdesign.locking.service.DistributedLockService;
import com.systemdesign.locking.service.FencingTokenService;
import com.systemdesign.locking.service.LockConfigService;
import com.systemdesign.locking.service.LockMetricsService;
import com.systemdesign.locking.service.LockNodeClient;
import com.systemdesign.locking.service.ProtectedResourceService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthAndConfigController {

    private final DistributedLockService lockService;
    private final ProtectedResourceService resourceService;
    private final LockConfigService configService;
    private final FencingTokenService fencingTokenService;
    private final LockMetricsService metricsService;

    public HealthAndConfigController(
            DistributedLockService lockService,
            ProtectedResourceService resourceService,
            LockConfigService configService,
            FencingTokenService fencingTokenService,
            LockMetricsService metricsService) {
        this.lockService = lockService;
        this.resourceService = resourceService;
        this.configService = configService;
        this.fencingTokenService = fencingTokenService;
        this.metricsService = metricsService;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        List<NodeHealthStatus> statuses = lockService.getNodes().stream()
                .map(LockNodeClient::health)
                .toList();
        int reachableCount = (int) statuses.stream().filter(NodeHealthStatus::reachable).count();
        boolean pgUp = resourceService.isPostgresUp();
        String overall = (pgUp && reachableCount == statuses.size()) ? "UP" : "DEGRADED";
        return new HealthResponse(overall, reachableCount, statuses.size(), pgUp ? "UP" : "DOWN", statuses, Instant.now());
    }

    @GetMapping("/config")
    public LockConfigDto getConfig() {
        return configService.getConfig();
    }

    @PutMapping("/config")
    public LockConfigDto updateConfig(@Valid @RequestBody UpdateConfigRequest request) {
        LockConfigDto updated = configService.updateConfig(request);
        metricsService.recordEvent(
                "CONFIG",
                "OK",
                "Updated mode=" + updated.mode() + ", fencing=" + (updated.fencingTokensEnabled() ? "ON" : "OFF"),
                "lease=" + updated.defaultLeaseMs() + "ms, clockDrift=" + updated.clockDriftAllowanceMs() + "ms"
        );
        return updated;
    }

    @GetMapping("/nodes")
    public NodesResponse listNodes() {
        return lockService.getNodesStatus();
    }

    @PutMapping("/nodes/{index}")
    public NodeHealthStatus updateNodePartition(
            @PathVariable int index,
            @RequestBody NodePartitionRequest request) {
        return lockService.setNodePartitioned(index, request.partitioned());
    }

    @GetMapping("/metrics")
    public MetricsResponse getMetrics() {
        List<NodeHealthStatus> statuses = lockService.getNodes().stream()
                .map(LockNodeClient::health)
                .toList();
        int up = (int) statuses.stream().filter(NodeHealthStatus::reachable).count();
        int available = (int) statuses.stream().filter(NodeHealthStatus::up).count();
        return metricsService.snapshot(
                fencingTokenService.currentToken(),
                lockService.countActiveLockKeys(),
                up,
                available
        );
    }

    @PostMapping("/metrics/reset")
    public Map<String, Object> resetMetrics() {
        metricsService.reset();
        return Map.of("reset", true);
    }
}
