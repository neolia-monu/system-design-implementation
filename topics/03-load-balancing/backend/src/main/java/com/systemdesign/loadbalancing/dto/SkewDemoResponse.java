package com.systemdesign.loadbalancing.dto;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;

import java.util.Map;

public record SkewDemoResponse(
        String mode,
        LoadBalancingAlgorithm algorithm,
        int totalRequests,
        Map<String, Long> distribution,
        Map<String, Double> distributionPercent,
        Map<String, Integer> nodeWeights,
        Map<String, Integer> nodeDelaysMs,
        double avgLatencyMs,
        double p95LatencyMs,
        String explanation
) {}
