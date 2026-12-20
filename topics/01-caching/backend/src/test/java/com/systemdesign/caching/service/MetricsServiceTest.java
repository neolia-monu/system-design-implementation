package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.MetricsResponse;
import com.systemdesign.caching.model.CacheStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(MockitoExtension.class)
class MetricsServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    private MetricsService metricsService;

    @BeforeEach
    void setUp() {
        metricsService = new MetricsService(redisTemplate);
    }

    @Test
    void computesHitRatioAndAverageLatencies() {
        metricsService.recordRequest("GET product:1", CacheStatus.MISS, 250.0, true);
        metricsService.recordRequest("GET product:1", CacheStatus.HIT, 2.0, false);
        metricsService.recordRequest("GET product:1", CacheStatus.STAMPEDE_COALESCED, 4.0, false);
        metricsService.recordRequest("GET product:999", CacheStatus.NULL_HIT, 1.5, false);
        metricsService.recordRequest("GET product:2", CacheStatus.BYPASSED, 240.0, true);
        metricsService.recordCommand("REDIS", "GET product:1", "HIT", 1.2);

        MetricsResponse snapshot = metricsService.getMetrics();
        assertThat(snapshot.app().hits()).isEqualTo(2);
        assertThat(snapshot.app().nullHits()).isEqualTo(1);
        assertThat(snapshot.app().misses()).isEqualTo(1);
        assertThat(snapshot.app().bypasses()).isEqualTo(1);
        assertThat(snapshot.app().totalDbQueries()).isEqualTo(2);
        assertThat(snapshot.app().dbQueriesSaved()).isEqualTo(3);
        assertThat(snapshot.app().hitRatioPercent()).isEqualTo(75.0);
        assertThat(snapshot.app().avgHitLatencyMs()).isEqualTo(2.5);
        assertThat(snapshot.app().avgMissLatencyMs()).isEqualTo(250.0);
        assertThat(snapshot.latencySeries()).hasSize(5);
        assertThat(snapshot.commandLog()).hasSize(1);
    }

    @Test
    void resetClearsAllCountersAndHistory() {
        metricsService.recordRequest("GET product:1", CacheStatus.HIT, 1.0, false);
        metricsService.recordRequest("GET product:2", CacheStatus.MISS, 100.0, true);
        metricsService.recordRedisOp();
        metricsService.recordEviction(2);
        metricsService.recordCommand("REDIS", "DEL product:1", "1", 0.5);

        metricsService.reset();

        MetricsResponse snapshot = metricsService.getMetrics();
        assertThat(snapshot.app().hits()).isZero();
        assertThat(snapshot.app().misses()).isZero();
        assertThat(snapshot.app().nullHits()).isZero();
        assertThat(snapshot.app().bypasses()).isZero();
        assertThat(snapshot.app().evictions()).isZero();
        assertThat(snapshot.app().totalDbQueries()).isZero();
        assertThat(snapshot.app().totalRedisOps()).isZero();
        assertThat(snapshot.app().hitRatioPercent()).isZero();
        assertThat(snapshot.latencySeries()).isEmpty();
        assertThat(snapshot.commandLog()).isEmpty();
    }
}
