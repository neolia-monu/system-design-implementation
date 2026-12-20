package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.CacheConfigUpdateRequest;
import com.systemdesign.caching.model.CacheStrategy;
import com.systemdesign.caching.model.EvictionPolicy;
import org.springframework.stereotype.Service;

import java.util.concurrent.atomic.AtomicReference;

@Service
public class CacheConfigService {

    private static final int MIN_TTL_SECONDS = 1;
    private static final int MIN_SIMULATED_LATENCY_MS = 0;
    private static final int MAX_SIMULATED_LATENCY_MS = 5000;
    private static final int MIN_WRITE_BEHIND_DELAY_MS = 100;
    private static final int MAX_WRITE_BEHIND_DELAY_MS = 30000;
    private static final int MIN_MAX_MEMORY_MB = 16;
    private static final int MAX_MAX_MEMORY_MB = 1024;

    private final RedisCacheService redisCacheService;
    private final MetricsService metricsService;
    private final AtomicReference<CacheConfigDto> configRef = new AtomicReference<>(CacheConfigDto.defaultConfig());

    public CacheConfigService(RedisCacheService redisCacheService, MetricsService metricsService) {
        this.redisCacheService = redisCacheService;
        this.metricsService = metricsService;
    }

    public CacheConfigDto getConfig() {
        return configRef.get();
    }

    public CacheConfigDto updateConfig(CacheConfigUpdateRequest request) {
        if (request == null) {
            return configRef.get();
        }

        CacheConfigDto previous = configRef.get();

        boolean cacheEnabled = request.cacheEnabled() != null ? request.cacheEnabled() : previous.cacheEnabled();
        String strategy = previous.strategy();
        if (request.strategy() != null) {
            strategy = CacheStrategy.fromString(request.strategy()).name();
        }

        int ttlSeconds = request.ttlSeconds() != null
                ? Math.max(MIN_TTL_SECONDS, request.ttlSeconds())
                : previous.ttlSeconds();

        int simulatedDbLatencyMs = request.simulatedDbLatencyMs() != null
                ? clamp(request.simulatedDbLatencyMs(), MIN_SIMULATED_LATENCY_MS, MAX_SIMULATED_LATENCY_MS)
                : previous.simulatedDbLatencyMs();

        String evictionPolicy = previous.evictionPolicy();
        if (request.evictionPolicy() != null) {
            evictionPolicy = EvictionPolicy.fromValue(request.evictionPolicy()).getRedisValue();
        }

        int maxMemoryMb = request.maxMemoryMb() != null
                ? clamp(request.maxMemoryMb(), MIN_MAX_MEMORY_MB, MAX_MAX_MEMORY_MB)
                : previous.maxMemoryMb();

        boolean stampedeProtection = request.stampedeProtection() != null
                ? request.stampedeProtection()
                : previous.stampedeProtection();

        boolean nullCachingEnabled = request.nullCachingEnabled() != null
                ? request.nullCachingEnabled()
                : previous.nullCachingEnabled();

        int writeBehindDelayMs = request.writeBehindDelayMs() != null
                ? clamp(request.writeBehindDelayMs(), MIN_WRITE_BEHIND_DELAY_MS, MAX_WRITE_BEHIND_DELAY_MS)
                : previous.writeBehindDelayMs();

        CacheConfigDto updated = new CacheConfigDto(
                cacheEnabled,
                strategy,
                ttlSeconds,
                simulatedDbLatencyMs,
                evictionPolicy,
                maxMemoryMb,
                stampedeProtection,
                nullCachingEnabled,
                writeBehindDelayMs
        );

        configRef.set(updated);

        if (!previous.evictionPolicy().equals(updated.evictionPolicy()) || request.evictionPolicy() != null) {
            redisCacheService.configSet("maxmemory-policy", updated.evictionPolicy());
        }
        if (previous.maxMemoryMb() != updated.maxMemoryMb() || request.maxMemoryMb() != null) {
            redisCacheService.configSet("maxmemory", updated.maxMemoryMb() + "mb");
        }

        metricsService.recordCommand(
                "SYSTEM",
                "UPDATE_CONFIG strategy=" + updated.strategy() + " cacheEnabled=" + updated.cacheEnabled() + " ttl=" + updated.ttlSeconds() + "s",
                "OK",
                0.0
        );

        return updated;
    }

    private int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }
}
