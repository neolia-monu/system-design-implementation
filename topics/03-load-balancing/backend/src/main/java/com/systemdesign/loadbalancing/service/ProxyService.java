package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.dto.ProxyRequest;
import com.systemdesign.loadbalancing.dto.ProxyTraceResponse;
import com.systemdesign.loadbalancing.dto.TraceStep;
import com.systemdesign.loadbalancing.model.CircuitState;
import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class ProxyService {

    private static final int MAX_ATTEMPTS = 3;

    private final NodeRegistry nodeRegistry;
    private final LabConfigService configService;
    private final LoadBalancerSelector selector;
    private final NodeCircuitBreakerService circuitBreakerService;
    private final MetricsService metricsService;
    private final RestClient restClient;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    public ProxyService(
            NodeRegistry nodeRegistry,
            LabConfigService configService,
            LoadBalancerSelector selector,
            NodeCircuitBreakerService circuitBreakerService,
            MetricsService metricsService,
            RestClient upstreamRestClient
    ) {
        this.nodeRegistry = nodeRegistry;
        this.configService = configService;
        this.selector = selector;
        this.circuitBreakerService = circuitBreakerService;
        this.metricsService = metricsService;
        this.restClient = upstreamRestClient;
    }

    public ProxyTraceResponse forward(ProxyRequest request) {
        String requestId = UUID.randomUUID().toString().substring(0, 8);
        String clientIp = (request != null && request.clientIp() != null && !request.clientIp().isBlank())
                ? request.clientIp().trim()
                : "10.0.0.1";
        String path = normalizePath(request != null ? request.path() : null);

        LoadBalancingAlgorithm algorithm = configService.getAlgorithm();
        boolean cbEnabled = configService.isCircuitBreakerEnabled();
        boolean stickyEnabled = configService.isStickySessionsEnabled();

        List<TraceStep> steps = new ArrayList<>();
        Set<String> tried = new LinkedHashSet<>();
        long overallStart = System.currentTimeMillis();

        steps.add(new TraceStep("INGRESS", "OK",
                "Received request from " + clientIp + " for " + path + " (algo=" + algorithm + ")", 0));

        // Optional Redis sticky session lookup
        UpstreamNodeState stickyNode = null;
        boolean stickyHit = false;
        if (stickyEnabled) {
            String mappedNodeId = metricsService.getStickyNode(clientIp);
            if (mappedNodeId != null) {
                UpstreamNodeState candidate = nodeRegistry.findById(mappedNodeId).orElse(null);
                if (candidate != null && candidate.isHealthy()) {
                    stickyNode = candidate;
                    stickyHit = true;
                    steps.add(new TraceStep("STICKY_LOOKUP", "HIT",
                            "Redis session pinned " + clientIp + " -> " + mappedNodeId, 0));
                } else {
                    metricsService.clearStickyNode(clientIp);
                    steps.add(new TraceStep("STICKY_LOOKUP", "EVICT",
                            "Previous sticky node " + mappedNodeId + " is unhealthy; re-balancing", 0));
                }
            } else {
                steps.add(new TraceStep("STICKY_LOOKUP", "MISS",
                        "No sticky session in Redis for " + clientIp, 0));
            }
        }

        int retries = 0;
        boolean fallbackUsed = false;
        String lastError = null;
        String finalNodeId = null;
        CircuitState finalCircuitState = CircuitState.CLOSED;

        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            List<UpstreamNodeState> healthy = nodeRegistry.getHealthyNodes();
            UpstreamNodeState target;
            if (attempt == 0 && stickyNode != null) {
                target = stickyNode;
            } else {
                target = selector.select(algorithm, healthy, clientIp, tried);
            }

            if (target == null) {
                steps.add(new TraceStep("SELECT", "FAIL", "No remaining healthy upstream nodes available", 0));
                if (lastError == null) {
                    lastError = "No healthy upstream nodes available";
                }
                break;
            }

            tried.add(target.getId());
            finalNodeId = target.getId();
            if (attempt > 0) {
                retries++;
                fallbackUsed = true;
            }

            CircuitState stateBefore = circuitBreakerService.getState(target.getId());
            steps.add(new TraceStep(
                    attempt == 0 ? "SELECT" : "FAILOVER_SELECT",
                    "OK",
                    "Selected " + target.getId() + " (" + target.getBaseUrl() + ", weight=" + target.getWeight()
                            + ", activeConn=" + target.getActiveConnections() + ", cb=" + stateBefore + ")",
                    0
            ));

            long callStart = System.currentTimeMillis();
            target.incrementActiveConnections();
            try {
                Map<String, Object> body = circuitBreakerService.execute(
                        target.getId(),
                        cbEnabled,
                        () -> callUpstream(target, path)
                );
                long callDuration = System.currentTimeMillis() - callStart;
                long totalLatency = System.currentTimeMillis() - overallStart;
                target.recordRequest(true, callDuration);
                finalCircuitState = circuitBreakerService.getState(target.getId());

                if (stickyEnabled) {
                    metricsService.setStickyNode(clientIp, target.getId());
                }

                steps.add(new TraceStep("UPSTREAM_CALL", "OK",
                        "HTTP 200 from " + target.getId() + path + " in " + callDuration + "ms (cb=" + finalCircuitState + ")",
                        callDuration));

                metricsService.recordProxyOutcome(true, totalLatency, retries, stickyHit);
                metricsService.addLog(
                        "PROXY",
                        fallbackUsed ? "WARN" : "INFO",
                        target.getId(),
                        clientIp + " -> " + target.getId() + " " + path + " [" + algorithm + "]"
                                + (stickyHit ? " (sticky)" : "")
                                + (fallbackUsed ? " (retry #" + retries + ")" : ""),
                        totalLatency,
                        200
                );

                return new ProxyTraceResponse(
                        requestId,
                        target.getId(),
                        algorithm,
                        clientIp,
                        path,
                        200,
                        totalLatency,
                        finalCircuitState,
                        retries,
                        stickyHit,
                        fallbackUsed,
                        null,
                        body,
                        steps,
                        Instant.now()
                );
            } catch (NodeCircuitBreakerService.CircuitOpenException openEx) {
                long callDuration = System.currentTimeMillis() - callStart;
                finalCircuitState = CircuitState.OPEN;
                lastError = openEx.getMessage();
                target.recordRequest(false, callDuration);
                steps.add(new TraceStep("CIRCUIT_BREAKER", "OPEN",
                        "Short-circuited " + target.getId() + " — Resilience4j circuit is OPEN", callDuration));
                metricsService.addLog(
                        "CIRCUIT",
                        "WARN",
                        target.getId(),
                        "Circuit OPEN short-circuited call to " + target.getId() + ", failing over",
                        callDuration,
                        503
                );
            } catch (Exception ex) {
                long callDuration = System.currentTimeMillis() - callStart;
                finalCircuitState = circuitBreakerService.getState(target.getId());
                lastError = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
                target.recordRequest(false, callDuration);
                steps.add(new TraceStep("UPSTREAM_CALL", "ERROR",
                        target.getId() + " failed: " + lastError + " (cb now " + finalCircuitState + ")", callDuration));
                metricsService.addLog(
                        "PROXY",
                        "ERROR",
                        target.getId(),
                        target.getId() + " failed for " + clientIp + ": " + lastError,
                        callDuration,
                        502
                );
            } finally {
                target.decrementActiveConnections();
            }
        }

        long totalLatency = System.currentTimeMillis() - overallStart;
        metricsService.recordProxyOutcome(false, totalLatency, retries, stickyHit);

        return new ProxyTraceResponse(
                requestId,
                finalNodeId != null ? finalNodeId : "none",
                algorithm,
                clientIp,
                path,
                503,
                totalLatency,
                finalCircuitState,
                retries,
                stickyHit,
                fallbackUsed,
                lastError != null ? lastError : "All upstream attempts failed",
                Map.of("error", lastError != null ? lastError : "Service unavailable"),
                steps,
                Instant.now()
        );
    }

    private Map<String, Object> callUpstream(UpstreamNodeState node, String path) {
        int delayMs = node.getArtificialDelayMs();
        if (delayMs > 0) {
            try {
                Thread.sleep(delayMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new RuntimeException("Interrupted during artificial delay", e);
            }
        }

        int errorRate = node.getErrorRatePercent();
        if (errorRate > 0 && ThreadLocalRandom.current().nextInt(100) < errorRate) {
            throw new RuntimeException("Simulated HTTP 500 error injected on " + node.getId());
        }

        String raw = restClient.get()
                .uri(node.getBaseUrl() + path)
                .retrieve()
                .body(String.class);

        if (raw == null || raw.isBlank()) {
            return new LinkedHashMap<>(Map.of("node", node.getId(), "status", "OK"));
        }
        try {
            return jsonMapper.readValue(raw, new TypeReference<LinkedHashMap<String, Object>>() {});
        } catch (Exception e) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("node", node.getId());
            fallback.put("raw", raw);
            return fallback;
        }
    }

    private static String normalizePath(String path) {
        if (path == null || path.isBlank()) {
            return "/api/work";
        }
        String trimmed = path.trim();
        return trimmed.startsWith("/") ? trimmed : "/" + trimmed;
    }
}
