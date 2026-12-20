package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import jakarta.annotation.PostConstruct;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.concurrent.atomic.AtomicLong;

@Service
public class HealthCheckerService {

    private final NodeRegistry nodeRegistry;
    private final LabConfigService configService;
    private final MetricsService metricsService;
    private final RestClient restClient;
    private final AtomicLong lastRunAtMs = new AtomicLong(0);

    public HealthCheckerService(
            NodeRegistry nodeRegistry,
            LabConfigService configService,
            MetricsService metricsService,
            RestClient upstreamRestClient
    ) {
        this.nodeRegistry = nodeRegistry;
        this.configService = configService;
        this.metricsService = metricsService;
        this.restClient = upstreamRestClient;
    }

    @PostConstruct
    public void initialCheck() {
        checkAllNodes(false);
    }

    @Scheduled(fixedDelay = 1000)
    public void scheduledTick() {
        if (!configService.isActiveHealthChecks()) {
            return;
        }
        long now = System.currentTimeMillis();
        long interval = configService.getHealthCheckIntervalMs();
        if (now - lastRunAtMs.get() < interval) {
            return;
        }
        checkAllNodes(true);
    }

    public void checkAllNodes(boolean logTransitions) {
        lastRunAtMs.set(System.currentTimeMillis());
        for (UpstreamNodeState node : nodeRegistry.getAllNodes()) {
            boolean wasUp = node.isContainerUp();
            long start = System.currentTimeMillis();
            try {
                String body = restClient.get()
                        .uri(node.getBaseUrl() + "/health")
                        .retrieve()
                        .body(String.class);
                long latency = System.currentTimeMillis() - start;
                boolean up = body != null && body.contains("UP");
                node.recordHealthCheck(up, latency, up ? null : "Unexpected /health payload");
                if (logTransitions && wasUp != up) {
                    metricsService.addLog(
                            "HEALTH",
                            up ? "INFO" : "ERROR",
                            node.getId(),
                            up ? "Active probe recovered " + node.getId() + " (" + latency + "ms)"
                                    : "Active probe marked " + node.getId() + " DOWN",
                            latency,
                            up ? 200 : 503
                    );
                }
            } catch (Exception ex) {
                long latency = System.currentTimeMillis() - start;
                node.recordHealthCheck(false, latency, ex.getClass().getSimpleName() + ": " + ex.getMessage());
                if (logTransitions && wasUp) {
                    metricsService.addLog(
                            "HEALTH",
                            "ERROR",
                            node.getId(),
                            "Active probe failed for " + node.getId() + " (" + ex.getClass().getSimpleName() + ")",
                            latency,
                            503
                    );
                }
            }
        }
    }
}
