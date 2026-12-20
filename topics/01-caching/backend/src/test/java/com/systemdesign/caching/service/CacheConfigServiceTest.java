package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.CacheConfigUpdateRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class CacheConfigServiceTest {

    @Mock
    private RedisCacheService redisCacheService;

    @Mock
    private MetricsService metricsService;

    private CacheConfigService service;

    @BeforeEach
    void setUp() {
        service = new CacheConfigService(redisCacheService, metricsService);
    }

    @Test
    void returnsDefaultsInitially() {
        CacheConfigDto cfg = service.getConfig();
        assertThat(cfg.cacheEnabled()).isTrue();
        assertThat(cfg.strategy()).isEqualTo("CACHE_ASIDE");
        assertThat(cfg.ttlSeconds()).isEqualTo(30);
        assertThat(cfg.simulatedDbLatencyMs()).isEqualTo(250);
        assertThat(cfg.evictionPolicy()).isEqualTo("allkeys-lru");
        assertThat(cfg.maxMemoryMb()).isEqualTo(64);
        assertThat(cfg.stampedeProtection()).isFalse();
        assertThat(cfg.nullCachingEnabled()).isFalse();
        assertThat(cfg.writeBehindDelayMs()).isEqualTo(1500);
    }

    @Test
    void clampsNumericBoundsToValidRanges() {
        CacheConfigDto low = service.updateConfig(new CacheConfigUpdateRequest(
                null, null, 0, -50, null, 4, null, null, 10
        ));
        assertThat(low.ttlSeconds()).isEqualTo(1);
        assertThat(low.simulatedDbLatencyMs()).isEqualTo(0);
        assertThat(low.maxMemoryMb()).isEqualTo(16);
        assertThat(low.writeBehindDelayMs()).isEqualTo(100);

        CacheConfigDto high = service.updateConfig(new CacheConfigUpdateRequest(
                null, null, 120, 9999, null, 4096, null, null, 99999
        ));
        assertThat(high.ttlSeconds()).isEqualTo(120);
        assertThat(high.simulatedDbLatencyMs()).isEqualTo(5000);
        assertThat(high.maxMemoryMb()).isEqualTo(1024);
        assertThat(high.writeBehindDelayMs()).isEqualTo(30000);
    }

    @Test
    void updatesStrategyAndAppliesRedisConfigChanges() {
        CacheConfigDto updated = service.updateConfig(new CacheConfigUpdateRequest(
                false, "write_through", 45, 100, "allkeys-lfu", 128, true, true, 500
        ));

        assertThat(updated.cacheEnabled()).isFalse();
        assertThat(updated.strategy()).isEqualTo("WRITE_THROUGH");
        assertThat(updated.evictionPolicy()).isEqualTo("allkeys-lfu");
        assertThat(updated.maxMemoryMb()).isEqualTo(128);
        assertThat(updated.stampedeProtection()).isTrue();
        assertThat(updated.nullCachingEnabled()).isTrue();

        verify(redisCacheService).configSet("maxmemory-policy", "allkeys-lfu");
        verify(redisCacheService).configSet("maxmemory", "128mb");
    }

    @Test
    void rejectsInvalidStrategyAndEvictionPolicy() {
        assertThatThrownBy(() -> service.updateConfig(new CacheConfigUpdateRequest(
                null, "UNKNOWN_STRATEGY", null, null, null, null, null, null, null
        ))).isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> service.updateConfig(new CacheConfigUpdateRequest(
                null, null, null, null, "bogus-policy", null, null, null, null
        ))).isInstanceOf(IllegalArgumentException.class);
    }
}
