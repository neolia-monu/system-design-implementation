package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.dto.FailoverExperimentRequest;
import com.systemdesign.loadbalancing.dto.FailoverExperimentResponse;
import com.systemdesign.loadbalancing.dto.ProxyRequest;
import com.systemdesign.loadbalancing.dto.ProxyTraceResponse;
import com.systemdesign.loadbalancing.dto.SkewDemoRequest;
import com.systemdesign.loadbalancing.dto.SkewDemoResponse;
import com.systemdesign.loadbalancing.dto.TrafficBurstRequest;
import com.systemdesign.loadbalancing.dto.TrafficBurstResponse;
import com.systemdesign.loadbalancing.model.CircuitState;
import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class ExperimentService {

    private final ProxyService proxyService;
    private final NodeRegistry nodeRegistry;
    private final LabConfigService configService;
    private final NodeCircuitBreakerService circuitBreakerService;
    private final MetricsService metricsService;

    public ExperimentService(
            ProxyService proxyService,
            NodeRegistry nodeRegistry,
            LabConfigService configService,
            NodeCircuitBreakerService circuitBreakerService,
            MetricsService metricsService
    ) {
        this.proxyService = proxyService;
        this.nodeRegistry = nodeRegistry;
        this.configService = configService;
        this.circuitBreakerService = circuitBreakerService;
        this.metricsService = metricsService;
    }

    public TrafficBurstResponse runTrafficBurst(TrafficBurstRequest request) {
        String mode = "FIXED".equalsIgnoreCase(request.clientIpMode()) ? "FIXED" : "RANDOM";
        String fixedIp = (request.fixedClientIp() != null && !request.fixedClientIp().isBlank())
                ? request.fixedClientIp().trim()
                : "203.0.113.42";
        int count = request.count();
        int concurrency = Math.max(1, Math.min(25, request.concurrency()));

        long start = System.currentTimeMillis();
        List<TrafficBurstResponse.TimelinePoint> timeline = Collections.synchronizedList(new ArrayList<>());

        try (ExecutorService pool = Executors.newFixedThreadPool(concurrency)) {
            List<CompletableFuture<Void>> futures = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                final int idx = i + 1;
                final String clientIp = "FIXED".equals(mode) ? fixedIp : randomClientIp(idx);
                futures.add(CompletableFuture.runAsync(() -> {
                    ProxyTraceResponse trace = proxyService.forward(new ProxyRequest(clientIp, "/api/work"));
                    timeline.add(new TrafficBurstResponse.TimelinePoint(
                            idx,
                            trace.selectedNode(),
                            trace.clientIp(),
                            trace.statusCode(),
                            trace.latencyMs(),
                            trace.retries(),
                            trace.stickyHit()
                    ));
                }, pool));
            }
            CompletableFuture.allOf(futures.toArray(CompletableFuture[]::new)).join();
        }

        long elapsed = System.currentTimeMillis() - start;
        timeline.sort(Comparator.comparingInt(TrafficBurstResponse.TimelinePoint::index));

        Map<String, Long> distribution = initDistribution();
        int succeeded = 0;
        int failed = 0;
        int retries = 0;
        List<Long> latencies = new ArrayList<>(timeline.size());

        for (TrafficBurstResponse.TimelinePoint p : timeline) {
            distribution.merge(p.nodeId(), 1L, Long::sum);
            if (p.statusCode() >= 200 && p.statusCode() < 300) {
                succeeded++;
            } else {
                failed++;
            }
            retries += p.retries();
            latencies.add(p.latencyMs());
        }

        Map<String, Double> distributionPct = toPercentages(distribution, count);
        return new TrafficBurstResponse(
                configService.getAlgorithm(),
                mode,
                fixedIp,
                count,
                succeeded,
                failed,
                retries,
                average(latencies),
                percentile(latencies, 0.95),
                elapsed,
                distribution,
                distributionPct,
                timeline
        );
    }

    public FailoverExperimentResponse runFailover(FailoverExperimentRequest request) {
        UpstreamNodeState target = nodeRegistry.getRequired(request.downNodeId());
        boolean restoreAfter = request.restoreAfter() == null || request.restoreAfter();
        boolean triggerViaErrorRate = request.triggerViaErrorRate() != null && request.triggerViaErrorRate();
        int duringCount = Math.max(4, Math.min(60, request.requestCount()));

        boolean prevDown = target.isSimulatedDown();
        int prevErrorRate = target.getErrorRatePercent();
        CircuitState cbBefore = circuitBreakerService.getState(target.getId());

        // Phase 1: Baseline burst (6 requests)
        int baselineCount = 6;
        Map<String, Long> beforeDist = initDistribution();
        List<Long> beforeLatencies = new ArrayList<>();
        for (int i = 0; i < baselineCount; i++) {
            ProxyTraceResponse trace = proxyService.forward(new ProxyRequest(randomClientIp(i + 1), "/api/work"));
            beforeDist.merge(trace.selectedNode(), 1L, Long::sum);
            beforeLatencies.add(trace.latencyMs());
        }

        // Phase 2: Induce failure (either 100% error injection to trip Resilience4j CB, or simulatedDown)
        if (triggerViaErrorRate) {
            target.setSimulatedDown(false);
            target.setErrorRatePercent(100);
            metricsService.addLog("LAB", "WARN", target.getId(),
                    "Failover Lab injected 100% error rate on " + target.getId() + " to trip circuit breaker", 0L, null);
        } else {
            target.setSimulatedDown(true);
            metricsService.addLog("LAB", "WARN", target.getId(),
                    "Failover Lab marked " + target.getId() + " DOWN", 0L, null);
        }

        Map<String, Long> duringDist = initDistribution();
        List<Long> duringLatencies = new ArrayList<>();
        List<FailoverExperimentResponse.EventPoint> events = new ArrayList<>();
        int failedDuring = 0;
        int failoverRetries = 0;
        boolean cbTripped = false;

        for (int i = 0; i < duringCount; i++) {
            ProxyTraceResponse trace = proxyService.forward(new ProxyRequest(randomClientIp(100 + i), "/api/work"));
            duringDist.merge(trace.selectedNode(), 1L, Long::sum);
            duringLatencies.add(trace.latencyMs());
            if (trace.statusCode() >= 400) {
                failedDuring++;
            }
            failoverRetries += trace.retries();
            CircuitState cbNow = circuitBreakerService.getState(target.getId());
            if (cbNow == CircuitState.OPEN) {
                cbTripped = true;
            }
            events.add(new FailoverExperimentResponse.EventPoint(
                    i + 1,
                    trace.selectedNode(),
                    trace.statusCode(),
                    trace.latencyMs(),
                    trace.retries(),
                    cbNow,
                    trace.fallbackUsed()
            ));
        }

        CircuitState cbDuring = circuitBreakerService.getState(target.getId());
        if (cbDuring == CircuitState.OPEN) {
            cbTripped = true;
        }

        if (restoreAfter) {
            target.setSimulatedDown(prevDown);
            target.setErrorRatePercent(prevErrorRate);
            metricsService.addLog("LAB", "INFO", target.getId(),
                    "Failover Lab restored " + target.getId() + " (cb=" + circuitBreakerService.getState(target.getId()) + ")", 0L, null);
        }

        CircuitState cbAfter = circuitBreakerService.getState(target.getId());
        String summary;
        if (triggerViaErrorRate) {
            summary = cbTripped
                    ? target.getId() + " threw 100% errors, tripped Resilience4j Circuit Breaker to OPEN, and "
                            + failoverRetries + " failover retry call(s) protected callers."
                    : target.getId() + " threw errors and triggered " + failoverRetries
                            + " failover retry call(s). Enable Circuit Breaker & send more traffic to trip OPEN.";
        } else {
            summary = target.getId() + " was removed from the healthy pool; all " + duringCount
                    + " requests routed cleanly to remaining nodes (" + failedDuring + " failed).";
        }

        return new FailoverExperimentResponse(
                target.getId(),
                duringCount,
                restoreAfter,
                cbTripped,
                cbBefore,
                cbDuring,
                cbAfter,
                beforeDist,
                duringDist,
                failedDuring,
                failoverRetries,
                average(beforeLatencies),
                average(duringLatencies),
                summary,
                events
        );
    }

    public SkewDemoResponse runSkewDemo(SkewDemoRequest request) {
        String mode = "LEAST_CONNECTIONS".equalsIgnoreCase(request.mode())
                ? "LEAST_CONNECTIONS"
                : "WEIGHTED";
        int count = Math.max(6, Math.min(60, request.count()));
        int concurrency = Math.max(1, Math.min(20, request.concurrency()));

        LoadBalancingAlgorithm prevAlgo = configService.getAlgorithm();
        List<UpstreamNodeState> all = nodeRegistry.getAllNodes();
        Map<String, Integer> prevWeights = new LinkedHashMap<>();
        Map<String, Integer> prevDelays = new LinkedHashMap<>();
        for (UpstreamNodeState n : all) {
            prevWeights.put(n.getId(), n.getWeight());
            prevDelays.put(n.getId(), n.getArtificialDelayMs());
        }

        Map<String, Integer> appliedWeights = new LinkedHashMap<>();
        Map<String, Integer> appliedDelays = new LinkedHashMap<>();
        String explanation;

        try {
            if ("WEIGHTED".equals(mode)) {
                configService.setAlgorithm(LoadBalancingAlgorithm.WEIGHTED_ROUND_ROBIN);
                int[] weights = {1, 2, 5};
                for (int i = 0; i < all.size(); i++) {
                    int w = weights[Math.min(i, weights.length - 1)];
                    all.get(i).setWeight(w);
                    all.get(i).setArtificialDelayMs(0);
                    all.get(i).setCurrentWeight(0);
                    appliedWeights.put(all.get(i).getId(), w);
                    appliedDelays.put(all.get(i).getId(), 0);
                }
                explanation = "Applied Smooth Weighted Round Robin with weights 1 : 2 : 5. Expect ~12.5% / ~25% / ~62.5% traffic share.";
            } else {
                configService.setAlgorithm(LoadBalancingAlgorithm.LEAST_CONNECTIONS);
                for (int i = 0; i < all.size(); i++) {
                    int d = (i == 0) ? 180 : 0;
                    all.get(i).setArtificialDelayMs(d);
                    appliedWeights.put(all.get(i).getId(), all.get(i).getWeight());
                    appliedDelays.put(all.get(i).getId(), d);
                }
                explanation = "Injected 180ms latency on node-1 with concurrency=" + concurrency
                        + ". Least Connections shifts traffic away from the slow node while its sockets stay busy.";
            }

            TrafficBurstResponse burst = runTrafficBurst(new TrafficBurstRequest(count, concurrency, "RANDOM", null));

            return new SkewDemoResponse(
                    mode,
                    configService.getAlgorithm(),
                    burst.totalRequests(),
                    burst.distribution(),
                    burst.distributionPercent(),
                    appliedWeights,
                    appliedDelays,
                    burst.avgLatencyMs(),
                    burst.p95LatencyMs(),
                    explanation
            );
        } finally {
            configService.setAlgorithm(prevAlgo);
            for (UpstreamNodeState n : all) {
                n.setWeight(prevWeights.getOrDefault(n.getId(), 1));
                n.setArtificialDelayMs(prevDelays.getOrDefault(n.getId(), 0));
            }
        }
    }

    private Map<String, Long> initDistribution() {
        Map<String, Long> map = new LinkedHashMap<>();
        for (UpstreamNodeState node : nodeRegistry.getAllNodes()) {
            map.put(node.getId(), 0L);
        }
        return map;
    }

    private static Map<String, Double> toPercentages(Map<String, Long> dist, int total) {
        Map<String, Double> pct = new LinkedHashMap<>();
        for (Map.Entry<String, Long> entry : dist.entrySet()) {
            double val = total == 0 ? 0.0 : (entry.getValue() * 100.0) / total;
            pct.put(entry.getKey(), Math.round(val * 10.0) / 10.0);
        }
        return pct;
    }

    private static String randomClientIp(int seed) {
        int octet3 = Math.floorMod(seed * 37 + ThreadLocalRandom.current().nextInt(250), 250);
        int octet4 = Math.floorMod(seed * 13 + ThreadLocalRandom.current().nextInt(250), 254) + 1;
        return "10.24." + octet3 + "." + octet4;
    }

    private static double average(List<Long> values) {
        if (values.isEmpty()) {
            return 0.0;
        }
        long sum = 0;
        for (Long v : values) {
            sum += v;
        }
        return Math.round((sum * 100.0) / values.size()) / 100.0;
    }

    private static double percentile(List<Long> values, double p) {
        if (values.isEmpty()) {
            return 0.0;
        }
        List<Long> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int idx = (int) Math.ceil(p * sorted.size()) - 1;
        idx = Math.max(0, Math.min(sorted.size() - 1, idx));
        return Math.round(sorted.get(idx) * 100.0) / 100.0;
    }
}
