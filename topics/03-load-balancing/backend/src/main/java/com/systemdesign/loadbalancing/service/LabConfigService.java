package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.config.UpstreamProperties;
import com.systemdesign.loadbalancing.dto.LabConfigDto;
import com.systemdesign.loadbalancing.dto.UpdateConfigRequest;
import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import org.springframework.stereotype.Service;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class LabConfigService {

    private final AtomicReference<LoadBalancingAlgorithm> algorithm =
            new AtomicReference<>(LoadBalancingAlgorithm.ROUND_ROBIN);
    private final AtomicBoolean activeHealthChecks = new AtomicBoolean(true);
    private final AtomicLong healthCheckIntervalMs;
    private final AtomicBoolean circuitBreakerEnabled = new AtomicBoolean(true);
    private final AtomicBoolean stickySessionsEnabled = new AtomicBoolean(false);

    public LabConfigService(UpstreamProperties properties) {
        this.healthCheckIntervalMs = new AtomicLong(Math.max(1000L, properties.getHealthCheckIntervalMs()));
    }

    public LabConfigDto getConfig() {
        return new LabConfigDto(
                algorithm.get(),
                activeHealthChecks.get(),
                healthCheckIntervalMs.get(),
                circuitBreakerEnabled.get(),
                stickySessionsEnabled.get()
        );
    }

    public LabConfigDto update(UpdateConfigRequest request) {
        if (request.algorithm() != null) {
            algorithm.set(request.algorithm());
        }
        if (request.activeHealthChecks() != null) {
            activeHealthChecks.set(request.activeHealthChecks());
        }
        if (request.healthCheckIntervalMs() != null) {
            healthCheckIntervalMs.set(Math.max(1000L, Math.min(60000L, request.healthCheckIntervalMs())));
        }
        if (request.circuitBreakerEnabled() != null) {
            circuitBreakerEnabled.set(request.circuitBreakerEnabled());
        }
        if (request.stickySessionsEnabled() != null) {
            stickySessionsEnabled.set(request.stickySessionsEnabled());
        }
        return getConfig();
    }

    public LoadBalancingAlgorithm getAlgorithm() {
        return algorithm.get();
    }

    public void setAlgorithm(LoadBalancingAlgorithm algo) {
        this.algorithm.set(algo);
    }

    public boolean isActiveHealthChecks() {
        return activeHealthChecks.get();
    }

    public long getHealthCheckIntervalMs() {
        return healthCheckIntervalMs.get();
    }

    public boolean isCircuitBreakerEnabled() {
        return circuitBreakerEnabled.get();
    }

    public boolean isStickySessionsEnabled() {
        return stickySessionsEnabled.get();
    }
}
