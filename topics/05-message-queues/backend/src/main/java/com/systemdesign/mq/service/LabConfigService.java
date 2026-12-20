package com.systemdesign.mq.service;

import com.systemdesign.mq.config.RabbitTopologyConfig;
import com.systemdesign.mq.model.ApiDtos.ConfigUpdateRequest;
import com.systemdesign.mq.model.LabConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.MessageListenerContainer;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class LabConfigService {

    private static final Logger log = LoggerFactory.getLogger(LabConfigService.class);

    private static final List<String> CONTROLLABLE_LISTENER_IDS = List.of(
            RabbitTopologyConfig.ORDERS_LISTENER_ID,
            RabbitTopologyConfig.AUDIT_LISTENER_ID,
            RabbitTopologyConfig.ANALYTICS_LISTENER_ID
    );

    private final AtomicReference<LabConfig> configRef = new AtomicReference<>(LabConfig.defaults());
    private final RabbitListenerEndpointRegistry listenerRegistry;

    public LabConfigService(RabbitListenerEndpointRegistry listenerRegistry) {
        this.listenerRegistry = listenerRegistry;
    }

    public LabConfig getConfig() {
        return configRef.get();
    }

    public LabConfig updateConfig(ConfigUpdateRequest update) {
        LabConfig current = configRef.get();

        LabConfig next = new LabConfig(
                update.routingMode() != null ? update.routingMode() : current.routingMode(),
                update.consumersPaused() != null ? update.consumersPaused() : current.consumersPaused(),
                update.maxRetries() != null ? clamp(update.maxRetries(), 0, 10) : current.maxRetries(),
                update.retryBackoffMs() != null ? clamp(update.retryBackoffMs(), 50L, 5000L) : current.retryBackoffMs(),
                update.consumerProcessingMs() != null ? clamp(update.consumerProcessingMs(), 0L, 5000L) : current.consumerProcessingMs(),
                update.failureRatePercent() != null ? clamp(update.failureRatePercent(), 0, 100) : current.failureRatePercent(),
                update.idempotencyEnabled() != null ? update.idempotencyEnabled() : current.idempotencyEnabled()
        );

        configRef.set(next);
        applyPauseState(next.consumersPaused());
        return next;
    }

    private void applyPauseState(boolean paused) {
        for (String id : CONTROLLABLE_LISTENER_IDS) {
            MessageListenerContainer container = listenerRegistry.getListenerContainer(id);
            if (container == null) {
                continue;
            }
            try {
                if (paused && container.isRunning()) {
                    container.stop();
                    log.info("Paused RabbitMQ listener container: {}", id);
                } else if (!paused && !container.isRunning()) {
                    container.start();
                    log.info("Resumed RabbitMQ listener container: {}", id);
                }
            } catch (Exception ex) {
                log.warn("Could not toggle listener container {}: {}", id, ex.getMessage());
            }
        }
    }

    private int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private long clamp(long value, long min, long max) {
        return Math.max(min, Math.min(max, value));
    }
}
