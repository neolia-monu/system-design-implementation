package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.config.UpstreamLoadBalancerConfig;
import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.loadbalancer.LoadBalancerClient;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class LoadBalancerSelector {

    private final AtomicInteger roundRobinCounter = new AtomicInteger(0);
    private final Object weightedLock = new Object();
    private final LoadBalancerClient loadBalancerClient;

    @Autowired
    public LoadBalancerSelector(@Autowired(required = false) LoadBalancerClient loadBalancerClient) {
        this.loadBalancerClient = loadBalancerClient;
    }

    /**
     * Convenience constructor for pure unit tests.
     */
    public LoadBalancerSelector() {
        this.loadBalancerClient = null;
    }

    public UpstreamNodeState select(
            LoadBalancingAlgorithm algorithm,
            List<UpstreamNodeState> healthyNodes,
            String clientIp,
            Set<String> excludedNodeIds
    ) {
        List<UpstreamNodeState> candidates = healthyNodes.stream()
                .filter(UpstreamNodeState::isHealthy)
                .filter(node -> excludedNodeIds == null || !excludedNodeIds.contains(node.getId()))
                .toList();

        if (candidates.isEmpty()) {
            return null;
        }
        if (candidates.size() == 1) {
            return candidates.getFirst();
        }

        return switch (algorithm) {
            case ROUND_ROBIN -> selectRoundRobin(candidates);
            case WEIGHTED_ROUND_ROBIN -> selectSmoothWeightedRoundRobin(candidates);
            case LEAST_CONNECTIONS -> selectLeastConnections(candidates);
            case IP_HASH -> selectIpHash(candidates, clientIp);
            case SPRING_CLOUD_LB -> selectSpringCloudLb(candidates, excludedNodeIds);
        };
    }

    public UpstreamNodeState selectRoundRobin(List<UpstreamNodeState> candidates) {
        int index = Math.floorMod(roundRobinCounter.getAndIncrement(), candidates.size());
        return candidates.get(index);
    }

    /**
     * Nginx-style Smooth Weighted Round Robin (SWRR) so traffic spreads evenly
     * across requests instead of bursting all weighted requests to one node back-to-back.
     */
    public UpstreamNodeState selectSmoothWeightedRoundRobin(List<UpstreamNodeState> candidates) {
        synchronized (weightedLock) {
            int totalWeight = 0;
            UpstreamNodeState best = null;
            for (UpstreamNodeState node : candidates) {
                int effectiveWeight = Math.max(1, node.getWeight());
                node.setCurrentWeight(node.getCurrentWeight() + effectiveWeight);
                totalWeight += effectiveWeight;
                if (best == null || node.getCurrentWeight() > best.getCurrentWeight()) {
                    best = node;
                }
            }
            if (best != null) {
                best.setCurrentWeight(best.getCurrentWeight() - totalWeight);
            }
            return best;
        }
    }

    /**
     * Picks the node with fewest active in-flight connections; breaks ties using lower
     * average latency and then node id order for determinism.
     */
    public UpstreamNodeState selectLeastConnections(List<UpstreamNodeState> candidates) {
        return candidates.stream()
                .min(Comparator
                        .comparingInt(UpstreamNodeState::getActiveConnections)
                        .thenComparingDouble(UpstreamNodeState::getAvgLatencyMs)
                        .thenComparing(UpstreamNodeState::getId))
                .orElse(candidates.getFirst());
    }

    /**
     * Deterministic IP hash mapping over sorted healthy nodes.
     */
    public UpstreamNodeState selectIpHash(List<UpstreamNodeState> candidates, String clientIp) {
        String key = (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp.trim();
        List<UpstreamNodeState> sorted = candidates.stream()
                .sorted(Comparator.comparing(UpstreamNodeState::getId))
                .toList();
        long hash = sha256Hash64(key);
        int index = Math.floorMod(hash, sorted.size());
        return sorted.get(index);
    }

    /**
     * Delegates instance selection to Spring Cloud LoadBalancer's LoadBalancerClient
     * backed by UpstreamLoadBalancerConfig's dynamic ServiceInstanceListSupplier.
     */
    public UpstreamNodeState selectSpringCloudLb(
            List<UpstreamNodeState> candidates,
            Set<String> excludedNodeIds
    ) {
        if (loadBalancerClient != null) {
            for (int attempt = 0; attempt < candidates.size() + 1; attempt++) {
                ServiceInstance instance = loadBalancerClient.choose(UpstreamLoadBalancerConfig.SERVICE_ID);
                if (instance == null) {
                    break;
                }
                Map<String, String> meta = instance.getMetadata();
                String nodeId = meta.getOrDefault("nodeId", instance.getInstanceId());
                if (excludedNodeIds != null && excludedNodeIds.contains(nodeId)) {
                    continue;
                }
                for (UpstreamNodeState candidate : candidates) {
                    if (candidate.getId().equals(nodeId)) {
                        return candidate;
                    }
                }
            }
        }
        return selectRoundRobin(candidates);
    }

    private static long sha256Hash64(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            long value = 0;
            for (int i = 0; i < 8; i++) {
                value = (value << 8) | (digest[i] & 0xFFL);
            }
            return value & Long.MAX_VALUE;
        } catch (NoSuchAlgorithmException e) {
            return Math.abs((long) input.hashCode());
        }
    }
}
