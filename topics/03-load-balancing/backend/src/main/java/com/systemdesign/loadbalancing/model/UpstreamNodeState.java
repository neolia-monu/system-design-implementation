package com.systemdesign.loadbalancing.model;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

public class UpstreamNodeState {

    private static final int MAX_LATENCY_SAMPLES = 200;

    private final String id;
    private final String name;
    private final String host;
    private final int port;
    private final String zone;
    private final String baseUrl;

    private final AtomicInteger weight;
    private final AtomicBoolean simulatedDown = new AtomicBoolean(false);
    private final AtomicInteger artificialDelayMs = new AtomicInteger(0);
    private final AtomicInteger errorRatePercent = new AtomicInteger(0);

    private final AtomicBoolean containerUp = new AtomicBoolean(false);
    private volatile Instant lastHealthCheckAt;
    private volatile Long lastHealthLatencyMs;
    private volatile String lastHealthError;

    private final AtomicInteger activeConnections = new AtomicInteger(0);
    private final AtomicLong totalRequests = new AtomicLong(0);
    private final AtomicLong successfulRequests = new AtomicLong(0);
    private final AtomicLong failedRequests = new AtomicLong(0);
    private final AtomicLong totalLatencyMs = new AtomicLong(0);
    private final Deque<Long> latencySamples = new ArrayDeque<>();

    // Smooth Weighted Round Robin state (Nginx SWRR)
    private int currentWeight = 0;

    public UpstreamNodeState(String id, String name, String host, int port, String zone, int initialWeight) {
        this.id = id;
        this.name = name;
        this.host = host;
        this.port = port;
        this.zone = zone;
        this.baseUrl = "http://" + host + ":" + port;
        this.weight = new AtomicInteger(Math.max(1, Math.min(10, initialWeight)));
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getHost() {
        return host;
    }

    public int getPort() {
        return port;
    }

    public String getZone() {
        return zone;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public int getWeight() {
        return weight.get();
    }

    public void setWeight(int weight) {
        this.weight.set(Math.max(1, Math.min(10, weight)));
    }

    public boolean isSimulatedDown() {
        return simulatedDown.get();
    }

    public void setSimulatedDown(boolean simulatedDown) {
        this.simulatedDown.set(simulatedDown);
    }

    public int getArtificialDelayMs() {
        return artificialDelayMs.get();
    }

    public void setArtificialDelayMs(int artificialDelayMs) {
        this.artificialDelayMs.set(Math.max(0, Math.min(5000, artificialDelayMs)));
    }

    public int getErrorRatePercent() {
        return errorRatePercent.get();
    }

    public void setErrorRatePercent(int errorRatePercent) {
        this.errorRatePercent.set(Math.max(0, Math.min(100, errorRatePercent)));
    }

    public boolean isContainerUp() {
        return containerUp.get();
    }

    public void setContainerUp(boolean up) {
        this.containerUp.set(up);
    }

    public boolean isHealthy() {
        return !simulatedDown.get() && containerUp.get();
    }

    public Instant getLastHealthCheckAt() {
        return lastHealthCheckAt;
    }

    public Long getLastHealthLatencyMs() {
        return lastHealthLatencyMs;
    }

    public String getLastHealthError() {
        return lastHealthError;
    }

    public void recordHealthCheck(boolean up, long latencyMs, String error) {
        this.containerUp.set(up);
        this.lastHealthCheckAt = Instant.now();
        this.lastHealthLatencyMs = latencyMs;
        this.lastHealthError = error;
    }

    public int getActiveConnections() {
        return activeConnections.get();
    }

    public int incrementActiveConnections() {
        return activeConnections.incrementAndGet();
    }

    public int decrementActiveConnections() {
        int value = activeConnections.decrementAndGet();
        return Math.max(0, value);
    }

    public long getTotalRequests() {
        return totalRequests.get();
    }

    public long getSuccessfulRequests() {
        return successfulRequests.get();
    }

    public long getFailedRequests() {
        return failedRequests.get();
    }

    public void recordRequest(boolean success, long latencyMs) {
        totalRequests.incrementAndGet();
        if (success) {
            successfulRequests.incrementAndGet();
        } else {
            failedRequests.incrementAndGet();
        }
        totalLatencyMs.addAndGet(Math.max(0, latencyMs));
        synchronized (latencySamples) {
            if (latencySamples.size() >= MAX_LATENCY_SAMPLES) {
                latencySamples.pollFirst();
            }
            latencySamples.addLast(Math.max(0, latencyMs));
        }
    }

    public double getAvgLatencyMs() {
        long count = totalRequests.get();
        if (count == 0) {
            return 0.0;
        }
        return round2((double) totalLatencyMs.get() / count);
    }

    public double getP95LatencyMs() {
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

    public int getCurrentWeight() {
        return currentWeight;
    }

    public void setCurrentWeight(int currentWeight) {
        this.currentWeight = currentWeight;
    }

    public void resetMetrics() {
        totalRequests.set(0);
        successfulRequests.set(0);
        failedRequests.set(0);
        totalLatencyMs.set(0);
        currentWeight = 0;
        synchronized (latencySamples) {
            latencySamples.clear();
        }
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
