package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.model.CircuitState;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.springframework.cloud.client.circuitbreaker.CircuitBreakerFactory;
import org.springframework.stereotype.Service;

import java.util.function.Supplier;

@Service
public class NodeCircuitBreakerService {

    private static final String PREFIX = "upstream-";

    private final CircuitBreakerRegistry registry;
    private final CircuitBreakerFactory<?, ?> factory;

    public NodeCircuitBreakerService(
            CircuitBreakerRegistry registry,
            CircuitBreakerFactory<?, ?> factory) {
        this.registry = registry;
        this.factory = factory;
    }

    public CircuitState getState(String nodeId) {
        CircuitBreaker cb = registry.circuitBreaker(PREFIX + nodeId);
        return switch (cb.getState()) {
            case OPEN, FORCED_OPEN -> CircuitState.OPEN;
            case HALF_OPEN -> CircuitState.HALF_OPEN;
            default -> CircuitState.CLOSED;
        };
    }

    public void reset(String nodeId) {
        CircuitBreaker cb = registry.circuitBreaker(PREFIX + nodeId);
        cb.reset();
    }

    public void resetAll(Iterable<String> nodeIds) {
        for (String id : nodeIds) {
            reset(id);
        }
    }

    /**
     * Executes an upstream call wrapped in Spring Cloud's Resilience4j CircuitBreakerFactory
     * so state transitions (CLOSED -> OPEN -> HALF_OPEN) are tracked per upstream node.
     */
    public <T> T execute(String nodeId, boolean enabled, Supplier<T> action) {
        if (!enabled) {
            return action.get();
        }
        String cbId = PREFIX + nodeId;
        org.springframework.cloud.client.circuitbreaker.CircuitBreaker springCb = factory.create(cbId);
        return springCb.run(action, throwable -> {
            if (throwable instanceof CallNotPermittedException) {
                throw new CircuitOpenException(nodeId, "Circuit breaker OPEN for " + nodeId, throwable);
            }
            if (throwable instanceof RuntimeException re) {
                throw re;
            }
            throw new RuntimeException(throwable);
        });
    }

    public static class CircuitOpenException extends RuntimeException {
        private final String nodeId;

        public CircuitOpenException(String nodeId, String message, Throwable cause) {
            super(message, cause);
            this.nodeId = nodeId;
        }

        public String getNodeId() {
            return nodeId;
        }
    }
}
