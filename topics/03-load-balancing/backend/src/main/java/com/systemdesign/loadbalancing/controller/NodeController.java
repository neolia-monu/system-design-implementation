package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.NodeDto;
import com.systemdesign.loadbalancing.dto.UpdateNodeRequest;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import com.systemdesign.loadbalancing.service.MetricsService;
import com.systemdesign.loadbalancing.service.NodeCircuitBreakerService;
import com.systemdesign.loadbalancing.service.NodeRegistry;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/nodes")
public class NodeController {

    private final NodeRegistry nodeRegistry;
    private final MetricsService metricsService;
    private final NodeCircuitBreakerService circuitBreakerService;

    public NodeController(
            NodeRegistry nodeRegistry,
            MetricsService metricsService,
            NodeCircuitBreakerService circuitBreakerService
    ) {
        this.nodeRegistry = nodeRegistry;
        this.metricsService = metricsService;
        this.circuitBreakerService = circuitBreakerService;
    }

    @GetMapping
    public List<NodeDto> listNodes() {
        return metricsService.getNodeDtos();
    }

    @PutMapping("/{id}")
    public NodeDto updateNode(@PathVariable String id, @Valid @RequestBody UpdateNodeRequest request) {
        UpstreamNodeState node = nodeRegistry.getRequired(id);
        if (request.weight() != null) {
            node.setWeight(request.weight());
        }
        if (request.simulatedDown() != null) {
            node.setSimulatedDown(request.simulatedDown());
        }
        if (request.artificialDelayMs() != null) {
            node.setArtificialDelayMs(request.artificialDelayMs());
        }
        if (request.errorRatePercent() != null) {
            node.setErrorRatePercent(request.errorRatePercent());
        }
        if (Boolean.TRUE.equals(request.resetCircuitBreaker())) {
            circuitBreakerService.reset(id);
        }
        metricsService.addLog(
                "NODE",
                node.isSimulatedDown() ? "WARN" : "INFO",
                id,
                "Updated " + id + ": weight=" + node.getWeight()
                        + ", simulatedDown=" + node.isSimulatedDown()
                        + ", delay=" + node.getArtificialDelayMs() + "ms"
                        + ", errRate=" + node.getErrorRatePercent() + "%",
                0L,
                null
        );
        return metricsService.toNodeDto(node);
    }
}
