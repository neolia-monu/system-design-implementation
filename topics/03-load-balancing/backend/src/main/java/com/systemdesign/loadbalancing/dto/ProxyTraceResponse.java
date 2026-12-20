package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.CircuitState;
import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record ProxyTraceResponse(
        String requestId,
        String selectedNode,
        LoadBalancingAlgorithm algorithm,
        String clientIp,
        String path,
        int statusCode,
        long latencyMs,
        CircuitState circuitState,
        int retries,
        boolean stickyHit,
        boolean fallbackUsed,
        String errorMessage,
        Map<String, Object> upstreamBody,
        List<TraceStep> steps,
        Instant timestamp
) {}
