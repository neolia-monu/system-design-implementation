package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.dto.LogEventDto;
import com.systemdesign.loadbalancing.dto.MetricsResponse;
import com.systemdesign.loadbalancing.dto.NodeDto;
import com.systemdesign.loadbalancing.model.CircuitState;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class MetricsService {

    private static final int MAX_LATENCY_SAMPLES = 400;
    private static final int MAX_LOG_EVENTS = 120;
    private static final String STICKY_KEY_PREFIX = "lb:sticky:";

    private final NodeRegistry nodeRegistry;
    private final LabConfigService configService;
    private final NodeCircuitBreakerService circuitBreakerService;
    private final StringRedisTemplate redisTemplate;

    private final AtomicLong totalRequests = new AtomicLong(0);
    private final AtomicLong successfulRequests = new AtomicLong(0);
    private final AtomicLong failedRequests = new AtomicLong(0);
    private final AtomicLong totalRetries = new AtomicLong(0);
    private final AtomicLong stickyHits = new AtomicLong(0);
    private final AtomicLong totalLatencyMs = new AtomicLong(0);

    private final Deque<Long> latencySamples = new ArrayDeque<>();
    private final Deque<LogEventDto> logEvents = new ArrayDeque<>();

    @Autowired
    public MetricsService(
            NodeRegistry nodeRegistry,
            LabConfigService configService,
            NodeCircuitBreakerService circuitBreakerService,
            @Autowired(required = false) StringRedisTemplate redisTemplate
    ) {
        this.nodeRegistry = nodeRegistry;
        this.configService = configService;
        this.circuitBreakerService = circuitBreakerService;
        this.redisTemplate = redisTemplate;
    }

    public void recordProxyOutcome(boolean success, long latencyMs, int retries, boolean stickyHit) {
        totalRequests.incrementAndGet();
        if (success) {
            successfulRequests.incrementAndGet();
        } else {
            failedRequests.incrementAndGet();
        }
        totalRetries.addAndGet(Math.max(0, retries));
        if (stickyHit) {
            stickyHits.incrementAndGet();
        }
        totalLatencyMs.addAndGet(Math.max(0, latencyMs));
        synchronized (latencySamples) {
            if (latencySamples.size() >= MAX_LATENCY_SAMPLES) {
                latencySamples.pollFirst();
            }
            latencySamples.addLast(Math.max(0, latencyMs));
        }
    }

    public void addLog(String type, String level, String nodeId, String message, Long latencyMs, Integer statusCode) {
        LogEventDto event = new LogEventDto(
                UUID.randomUUID().toString().substring(0, 8),
                type,
                level,
                nodeId,
                message,
                latencyMs,
                statusCode,
                Instant.now()
        );
        synchronized (logEvents) {
            if (logEvents.size() >= MAX_LOG_EVENTS) {
                logEvents.pollFirst();
            }
            logEvents.addLast(event);
        }
    }

    public String getRedisStatus() {
        if (redisTemplate == null || redisTemplate.getConnectionFactory() == null) {
            return "DOWN";
        }
        try {
            String pong = redisTemplate.getConnectionFactory().getConnection().ping();
            return "PONG".equalsIgnoreCase(pong) ? "UP" : "DOWN";
        } catch (Exception e) {
            return "DOWN";
        }
    }

    public String getStickyNode(String clientIp) {
        if (redisTemplate == null || clientIp == null || clientIp.isBlank()) {
            return null;
        }
        try {
            return redisTemplate.opsForValue().get(STICKY_KEY_PREFIX + clientIp.trim());
        } catch (Exception e) {
            return null;
        }
    }

    public void setStickyNode(String clientIp, String nodeId) {
        if (redisTemplate == null || clientIp == null || clientIp.isBlank() || nodeId == null) {
            return;
        }
        try {
            redisTemplate.opsForValue().set(STICKY_KEY_PREFIX + clientIp.trim(), nodeId, Duration.ofMinutes(5));
        } catch (Exception ignored) {
            // Redis unavailable; continue without sticky persistence.
        }
    }

    public void clearStickyNode(String clientIp) {
        if (redisTemplate == null || clientIp == null || clientIp.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(STICKY_KEY_PREFIX + clientIp.trim());
        } catch (Exception ignored) {
        }
    }

    public NodeDto toNodeDto(UpstreamNodeState node) {
        return new NodeDto(
                node.getId(),
                node.getName(),
                node.getHost(),
                node.getPort(),
                node.getZone(),
                node.getBaseUrl(),
                node.getWeight(),
                node.isSimulatedDown(),
                node.getArtificialDelayMs(),
                node.getErrorRatePercent(),
                node.isContainerUp(),
                node.isHealthy(),
                circuitBreakerService.getState(node.getId()),
                node.getActiveConnections(),
                node.getTotalRequests(),
                node.getSuccessfulRequests(),
                node.getFailedRequests(),
                node.getAvgLatencyMs(),
                node.getP95LatencyMs(),
                node.getLastHealthCheckAt(),
                node.getLastHealthLatencyMs(),
                node.getLastHealthError()
        );
    }

    public List<NodeDto> getNodeDtos() {
        return nodeRegistry.getAllNodes().stream().map(this::toNodeDto).toList();
    }

    public MetricsResponse getMetrics() {
        List<NodeDto> nodes = getNodeDtos();
        Map<String, Long> distribution = new LinkedHashMap<>();
        int openCircuits = 0;
        int healthyNodes = 0;
        for (NodeDto node : nodes) {
            distribution.put(node.id(), node.totalRequests());
            if (node.circuitState() == CircuitState.OPEN) {
                openCircuits++;
            }
            if (node.healthy()) {
                healthyNodes++;
            }
        }

        long total = totalRequests.get();
        long failed = failedRequests.get();
        double errorRate = total == 0 ? 0.0 : round2((failed * 100.0) / total);
        double avgLatency = total == 0 ? 0.0 : round2((double) totalLatencyMs.get() / total);
        double p95Latency = computeP95();

        List<LogEventDto> recent;
        synchronized (logEvents) {
            recent = new ArrayList<>(logEvents);
        }
        Collections.reverse(recent);

        return new MetricsResponse(
                configService.getAlgorithm(),
                total,
                successfulRequests.get(),
                failed,
                totalRetries.get(),
                stickyHits.get(),
                errorRate,
                avgLatency,
                p95Latency,
                openCircuits,
                healthyNodes,
                nodes.size(),
                distribution,
                nodes,
                recent
        );
    }

    public void reset() {
        totalRequests.set(0);
        successfulRequests.set(0);
        failedRequests.set(0);
        totalRetries.set(0);
        stickyHits.set(0);
        totalLatencyMs.set(0);
        synchronized (latencySamples) {
            latencySamples.clear();
        }
        synchronized (logEvents) {
            logEvents.clear();
        }
        nodeRegistry.resetAllMetrics();
        List<String> nodeIds = nodeRegistry.getAllNodes().stream().map(UpstreamNodeState::getId).toList();
        circuitBreakerService.resetAll(nodeIds);
        addLog("SYSTEM", "INFO", null, "Metrics, node counters, and circuit breakers reset", 0L, null);
    }

    private double computeP95() {
        List<Long> sorted;
        synchronized (latencySamples) {
            if (latencySamples.isEmpty()) {
                return 0.0;
            }
            sorted = new ArrayList<>(latencySamples);
        }
        Collections.sort(sorted);
        int idx = (int) Math.ceil(0.95 * sorted.size()) - 1;
        idx = Math.max(0, Math.min(sorted.size() - 1, idx));
        return round2(sorted.get(idx));
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
