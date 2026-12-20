package com.systemdesign.consistenthashing.controller;

import com.systemdesign.consistenthashing.model.ApiModels.CompareRebalanceRequest;
import com.systemdesign.consistenthashing.model.ApiModels.CompareRebalanceResponse;
import com.systemdesign.consistenthashing.model.ApiModels.ConfigUpdateResponse;
import com.systemdesign.consistenthashing.model.ApiModels.FlushResponse;
import com.systemdesign.consistenthashing.model.ApiModels.GetKeyResponse;
import com.systemdesign.consistenthashing.model.ApiModels.HealthResponse;
import com.systemdesign.consistenthashing.model.ApiModels.HotKeyDemoRequest;
import com.systemdesign.consistenthashing.model.ApiModels.HotKeyDemoResponse;
import com.systemdesign.consistenthashing.model.ApiModels.MetricsResponse;
import com.systemdesign.consistenthashing.model.ApiModels.PutKeyRequest;
import com.systemdesign.consistenthashing.model.ApiModels.PutKeyResponse;
import com.systemdesign.consistenthashing.model.ApiModels.RingStateResponse;
import com.systemdesign.consistenthashing.model.ApiModels.SeedKeysRequest;
import com.systemdesign.consistenthashing.model.ApiModels.SeedKeysResponse;
import com.systemdesign.consistenthashing.model.ApiModels.VNodeSweepRequest;
import com.systemdesign.consistenthashing.model.ApiModels.VNodeSweepResponse;
import com.systemdesign.consistenthashing.model.LabConfig;
import com.systemdesign.consistenthashing.model.NodeActionResult;
import com.systemdesign.consistenthashing.service.ConsistentHashingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ConsistentHashingController {

    private final ConsistentHashingService service;

    public ConsistentHashingController(ConsistentHashingService service) {
        this.service = service;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return service.health();
    }

    @GetMapping("/config")
    public LabConfig getConfig() {
        return service.getConfig();
    }

    @PutMapping("/config")
    public ConfigUpdateResponse updateConfig(@Valid @RequestBody LabConfig next) {
        return service.updateConfig(next);
    }

    @GetMapping("/ring/state")
    public RingStateResponse getRingState() {
        return service.getRingState();
    }

    @PutMapping("/keys")
    public PutKeyResponse putKey(@Valid @RequestBody PutKeyRequest request) {
        return service.putKey(request);
    }

    @GetMapping("/keys/{key}")
    public ResponseEntity<GetKeyResponse> getKey(@PathVariable String key) {
        GetKeyResponse resp = service.getKey(key);
        if (!resp.found()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(resp);
        }
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/ring/nodes/{nodeId}/join")
    public NodeActionResult joinNode(@PathVariable String nodeId) {
        return service.joinNode(nodeId);
    }

    @PostMapping("/ring/nodes/{nodeId}/leave")
    public NodeActionResult leaveNode(@PathVariable String nodeId) {
        return service.leaveNode(nodeId);
    }

    @PostMapping("/experiments/seed-keys")
    public SeedKeysResponse seedKeys(@Valid @RequestBody(required = false) SeedKeysRequest req) {
        return service.seedKeys(req);
    }

    @PostMapping("/experiments/compare-rebalance")
    public CompareRebalanceResponse compareRebalance(@Valid @RequestBody(required = false) CompareRebalanceRequest req) {
        return service.compareRebalance(req);
    }

    @PostMapping("/experiments/vnode-sweep")
    public VNodeSweepResponse vnodeSweep(@Valid @RequestBody(required = false) VNodeSweepRequest req) {
        return service.vnodeSweep(req);
    }

    @PostMapping("/experiments/hot-key")
    public HotKeyDemoResponse hotKeyDemo(@Valid @RequestBody(required = false) HotKeyDemoRequest req) {
        return service.hotKeyDemo(req);
    }

    @PostMapping("/keys/flush")
    public FlushResponse flushAllKeys() {
        return service.flushAllKeys();
    }

    @GetMapping("/metrics")
    public MetricsResponse getMetrics() {
        return service.getMetrics();
    }

    @PostMapping("/metrics/reset")
    public MetricsResponse resetMetrics() {
        return service.resetMetrics();
    }
}
