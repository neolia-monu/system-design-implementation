package com.systemdesign.caching.service;

import com.systemdesign.caching.dto.ApiTraceResponse;
import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.ProductDto;
import com.systemdesign.caching.model.CacheStatus;
import com.systemdesign.caching.model.Product;
import com.systemdesign.caching.repository.ProductRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CachingServiceTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private RedisCacheService redisCacheService;

    @Mock
    private CacheConfigService configService;

    @Mock
    private MetricsService metricsService;

    private ScheduledExecutorService writeBehindExecutor;
    private CachingService cachingService;

    @BeforeEach
    void setUp() {
        writeBehindExecutor = Executors.newSingleThreadScheduledExecutor();
        cachingService = new CachingService(
                productRepository,
                redisCacheService,
                configService,
                metricsService,
                writeBehindExecutor
        );
    }

    @AfterEach
    void tearDown() {
        writeBehindExecutor.shutdownNow();
    }

    private Product sampleProduct(long id) {
        Product p = new Product("SKU-" + id, "Product " + id, "Caching", "Test desc", new BigDecimal("19.99"), 10);
        p.setId(id);
        p.setUpdatedAt(Instant.now());
        return p;
    }

    private CacheConfigDto config(boolean enabled, boolean stampede, boolean nullCaching) {
        return new CacheConfigDto(enabled, "CACHE_ASIDE", 30, 0, "allkeys-lru", 64, stampede, nullCaching, 500);
    }

    @Test
    void bypassesRedisWhenCacheDisabled() {
        when(configService.getConfig()).thenReturn(config(false, false, false));
        when(productRepository.findById(1L)).thenReturn(Optional.of(sampleProduct(1L)));

        ApiTraceResponse<ProductDto> response = cachingService.getProductById(1L, false);

        assertThat(response.data()).isNotNull();
        assertThat(response.trace().cacheStatus()).isEqualTo(CacheStatus.BYPASSED);
        assertThat(response.trace().dbQueried()).isTrue();
        verify(redisCacheService, never()).getRawWithTiming(anyString(), any());
    }

    @Test
    void returnsHitWithoutQueryingDatabase() {
        ProductDto dto = ProductDto.fromEntity(sampleProduct(1L));
        when(configService.getConfig()).thenReturn(config(true, false, false));
        when(redisCacheService.getRawWithTiming(eq("product:1"), any())).thenReturn(Optional.of("{\"id\":1}"));
        when(redisCacheService.deserialize("{\"id\":1}", ProductDto.class)).thenReturn(Optional.of(dto));
        when(redisCacheService.getTtlSeconds("product:1")).thenReturn(25L);

        ApiTraceResponse<ProductDto> response = cachingService.getProductById(1L, false);

        assertThat(response.data()).isEqualTo(dto);
        assertThat(response.trace().cacheStatus()).isEqualTo(CacheStatus.HIT);
        assertThat(response.trace().dbQueried()).isFalse();
        assertThat(response.trace().ttlRemainingSeconds()).isEqualTo(25L);
        verify(productRepository, never()).findById(anyLong());
    }

    @Test
    void queriesDatabaseAndPopulatesCacheOnMiss() {
        Product entity = sampleProduct(2L);
        when(configService.getConfig()).thenReturn(config(true, false, false));
        when(redisCacheService.getRawWithTiming(eq("product:2"), any())).thenReturn(Optional.empty());
        when(productRepository.findById(2L)).thenReturn(Optional.of(entity));
        when(redisCacheService.setJson(eq("product:2"), any(ProductDto.class), eq(30L))).thenReturn(1.1);

        ApiTraceResponse<ProductDto> response = cachingService.getProductById(2L, false);

        assertThat(response.data()).isNotNull();
        assertThat(response.data().id()).isEqualTo(2L);
        assertThat(response.trace().cacheStatus()).isEqualTo(CacheStatus.MISS);
        assertThat(response.trace().dbQueried()).isTrue();
        verify(redisCacheService).setJson(eq("product:2"), any(ProductDto.class), eq(30L));
    }

    @Test
    void cachesNullSentinelAndReturnsNullHitOnRepeat() {
        when(configService.getConfig()).thenReturn(config(true, false, true));
        when(redisCacheService.getRawWithTiming(eq("product:999"), any()))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(RedisCacheService.NULL_SENTINEL));
        when(productRepository.findById(999L)).thenReturn(Optional.empty());
        when(redisCacheService.setNullSentinel("product:999", 30L)).thenReturn(0.8);
        when(redisCacheService.getTtlSeconds("product:999")).thenReturn(29L);

        ApiTraceResponse<ProductDto> first = cachingService.getProductById(999L, false);
        assertThat(first.data()).isNull();
        assertThat(first.trace().cacheStatus()).isEqualTo(CacheStatus.MISS);
        assertThat(first.trace().dbQueried()).isTrue();
        verify(redisCacheService).setNullSentinel("product:999", 30L);

        ApiTraceResponse<ProductDto> second = cachingService.getProductById(999L, false);
        assertThat(second.data()).isNull();
        assertThat(second.trace().cacheStatus()).isEqualTo(CacheStatus.NULL_HIT);
        assertThat(second.trace().dbQueried()).isFalse();
        verify(productRepository, times(1)).findById(999L);
    }

    @Test
    void coalescesConcurrentMissesWhenStampedeProtectionEnabled() throws Exception {
        Product entity = sampleProduct(7L);
        ProductDto dto = ProductDto.fromEntity(entity);
        AtomicReference<String> fakeRedis = new AtomicReference<>(null);
        AtomicInteger dbCalls = new AtomicInteger();

        when(configService.getConfig()).thenReturn(config(true, true, false));
        when(redisCacheService.getRawWithTiming(eq("product:7"), any()))
                .thenAnswer(inv -> Optional.ofNullable(fakeRedis.get()));
        when(redisCacheService.deserialize(eq("{\"id\":7}"), eq(ProductDto.class)))
                .thenReturn(Optional.of(dto));
        when(redisCacheService.getTtlSeconds("product:7")).thenReturn(30L);
        when(redisCacheService.setJson(eq("product:7"), any(ProductDto.class), eq(30L)))
                .thenAnswer(inv -> {
                    fakeRedis.set("{\"id\":7}");
                    return 0.5;
                });
        when(productRepository.findById(7L)).thenAnswer(inv -> {
            dbCalls.incrementAndGet();
            Thread.sleep(60);
            return Optional.of(entity);
        });

        int threads = 8;
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            List<Future<ApiTraceResponse<ProductDto>>> futures = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    go.await(5, TimeUnit.SECONDS);
                    return cachingService.getProductByIdInternal(7L, false, true);
                }));
            }
            ready.await(5, TimeUnit.SECONDS);
            go.countDown();

            int misses = 0;
            int coalescedOrHit = 0;
            for (Future<ApiTraceResponse<ProductDto>> f : futures) {
                CacheStatus status = f.get(10, TimeUnit.SECONDS).trace().cacheStatus();
                if (status == CacheStatus.MISS) {
                    misses++;
                } else if (status == CacheStatus.STAMPEDE_COALESCED || status == CacheStatus.HIT) {
                    coalescedOrHit++;
                }
            }

            assertThat(dbCalls.get()).isEqualTo(1);
            assertThat(misses).isEqualTo(1);
            assertThat(coalescedOrHit).isEqualTo(threads - 1);
            verify(metricsService, times(threads)).recordRequest(anyString(), any(), anyDouble(), any(Boolean.class));
        } finally {
            pool.shutdownNow();
        }
    }
}
