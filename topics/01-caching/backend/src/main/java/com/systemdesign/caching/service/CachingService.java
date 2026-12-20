package com.systemdesign.caching.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.systemdesign.caching.dto.ApiTraceResponse;
import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.CreateProductRequest;
import com.systemdesign.caching.dto.FlushCacheResponse;
import com.systemdesign.caching.dto.ProductDto;
import com.systemdesign.caching.dto.RequestTrace;
import com.systemdesign.caching.dto.UpdateProductRequest;
import com.systemdesign.caching.dto.WarmCacheResponse;
import com.systemdesign.caching.model.CacheStatus;
import com.systemdesign.caching.model.CacheStrategy;
import com.systemdesign.caching.model.Product;
import com.systemdesign.caching.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class CachingService {

    private static final Logger log = LoggerFactory.getLogger(CachingService.class);
    private static final TypeReference<List<ProductDto>> PRODUCT_LIST_TYPE = new TypeReference<>() {};

    private final ProductRepository productRepository;
    private final RedisCacheService redisCacheService;
    private final CacheConfigService configService;
    private final MetricsService metricsService;
    private final ScheduledExecutorService writeBehindExecutor;

    private final ConcurrentHashMap<String, ReentrantLock> keyLocks = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<Long, PendingWriteBehind> pendingWriteBehinds = new ConcurrentHashMap<>();
    private final AtomicLong writeBehindGen = new AtomicLong();

    private record PendingWriteBehind(long generation, ProductDto payload, ScheduledFuture<?> future) {
    }

    public CachingService(ProductRepository productRepository,
                          RedisCacheService redisCacheService,
                          CacheConfigService configService,
                          MetricsService metricsService,
                          ScheduledExecutorService writeBehindExecutor) {
        this.productRepository = productRepository;
        this.redisCacheService = redisCacheService;
        this.configService = configService;
        this.metricsService = metricsService;
        this.writeBehindExecutor = writeBehindExecutor;
    }

    public ApiTraceResponse<List<ProductDto>> getAllProducts(boolean bypassCache) {
        long reqStart = System.nanoTime();
        String requestId = newRequestId();
        CacheConfigDto config = configService.getConfig();
        CacheStrategy strategy = CacheStrategy.fromString(config.strategy());
        String key = RedisCacheService.ALL_PRODUCTS_KEY;
        List<String> steps = new ArrayList<>();
        double[] redisLatency = new double[1];
        double dbLatency = 0.0;
        boolean dbQueried = false;
        CacheStatus status;
        Long ttlRemaining = null;
        List<ProductDto> products;

        if (!config.cacheEnabled() || bypassCache) {
            String reason = !config.cacheEnabled() ? "cache disabled globally" : "bypassCache=true";
            steps.add("1. Cache bypassed (" + reason + ")");
            long dbStart = System.nanoTime();
            products = overlayPendingWriteBehinds(queryAllProductsFromDb(config.simulatedDbLatencyMs()));
            dbLatency = RedisCacheService.elapsedMs(dbStart);
            dbQueried = true;
            status = CacheStatus.BYPASSED;
            metricsService.recordCommand("POSTGRES", "SELECT * FROM products ORDER BY id", products.size() + " rows", dbLatency);
            steps.add("2. PostgreSQL SELECT * FROM products -> " + products.size() + " rows (" + dbLatency + "ms)");
        } else {
            Optional<String> cachedRaw = redisCacheService.getRawWithTiming(key, redisLatency);
            Optional<List<ProductDto>> cachedList = cachedRaw.flatMap(json -> redisCacheService.deserialize(json, PRODUCT_LIST_TYPE));

            if (cachedList.isPresent()) {
                products = overlayPendingWriteBehinds(cachedList.get());
                ttlRemaining = redisCacheService.getTtlSeconds(key);
                status = CacheStatus.HIT;
                steps.add("1. Redis GET " + key + " -> HIT (" + round2(redisLatency[0]) + "ms, TTL=" + ttlRemaining + "s)");
                steps.add("2. Returned " + products.size() + " cached products without querying PostgreSQL");
            } else {
                steps.add("1. Redis GET " + key + " -> MISS (" + round2(redisLatency[0]) + "ms)");
                long dbStart = System.nanoTime();
                products = overlayPendingWriteBehinds(queryAllProductsFromDb(config.simulatedDbLatencyMs()));
                dbLatency = RedisCacheService.elapsedMs(dbStart);
                dbQueried = true;
                metricsService.recordCommand("POSTGRES", "SELECT * FROM products ORDER BY id", products.size() + " rows", dbLatency);
                steps.add("2. PostgreSQL SELECT * FROM products -> " + products.size() + " rows (" + dbLatency + "ms)");

                double setMs = redisCacheService.setJson(key, products, config.ttlSeconds());
                redisLatency[0] += setMs;
                ttlRemaining = (long) config.ttlSeconds();
                status = CacheStatus.MISS;
                steps.add("3. Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
            }
        }

        double totalMs = RedisCacheService.elapsedMs(reqStart);
        steps.add("Total request latency: " + totalMs + "ms");
        metricsService.recordRequest("GET " + key, status, totalMs, dbQueried);

        RequestTrace trace = new RequestTrace(
                requestId,
                "GET_ALL_PRODUCTS",
                key,
                status,
                strategy,
                totalMs,
                dbLatency,
                round2(redisLatency[0]),
                dbQueried,
                ttlRemaining,
                Instant.now(),
                steps
        );
        return new ApiTraceResponse<>(products, trace);
    }

    public ApiTraceResponse<ProductDto> getProductById(Long id, boolean bypassCache) {
        CacheConfigDto config = configService.getConfig();
        return getProductByIdInternal(id, bypassCache, config.stampedeProtection());
    }

    public ApiTraceResponse<ProductDto> getProductByIdInternal(Long id, boolean bypassCache, boolean useStampedeLock) {
        long reqStart = System.nanoTime();
        String requestId = newRequestId();
        CacheConfigDto config = configService.getConfig();
        CacheStrategy strategy = CacheStrategy.fromString(config.strategy());
        String key = RedisCacheService.productKey(id);
        List<String> steps = new ArrayList<>();
        double[] redisLatency = new double[1];
        double dbLatency = 0.0;
        boolean dbQueried = false;
        CacheStatus status;
        Long ttlRemaining = null;
        ProductDto product = null;

        if (!config.cacheEnabled() || bypassCache) {
            String reason = !config.cacheEnabled() ? "cache disabled globally" : "bypassCache=true";
            steps.add("1. Cache bypassed (" + reason + ")");
            long dbStart = System.nanoTime();
            product = queryProductByIdFromDb(id, config.simulatedDbLatencyMs()).orElse(null);
            dbLatency = RedisCacheService.elapsedMs(dbStart);
            dbQueried = true;
            status = CacheStatus.BYPASSED;
            metricsService.recordCommand("POSTGRES", "SELECT * FROM products WHERE id=" + id,
                    product != null ? "1 row" : "NOT_FOUND", dbLatency);
            steps.add("2. PostgreSQL SELECT WHERE id=" + id + " -> " + (product != null ? "FOUND" : "NOT_FOUND") + " (" + dbLatency + "ms)");
        } else {
            // Fast path: check Redis first
            Optional<String> firstRead = redisCacheService.getRawWithTiming(key, redisLatency);
            if (firstRead.isPresent()) {
                String raw = firstRead.get();
                if (RedisCacheService.NULL_SENTINEL.equals(raw)) {
                    ttlRemaining = redisCacheService.getTtlSeconds(key);
                    status = CacheStatus.NULL_HIT;
                    steps.add("1. Redis GET " + key + " -> NULL_HIT (__NULL__ sentinel, " + round2(redisLatency[0]) + "ms, TTL=" + ttlRemaining + "s)");
                    steps.add("2. Penetration shield blocked unnecessary PostgreSQL query");
                } else {
                    Optional<ProductDto> deserialized = redisCacheService.deserialize(raw, ProductDto.class);
                    if (deserialized.isPresent()) {
                        product = deserialized.get();
                        ttlRemaining = redisCacheService.getTtlSeconds(key);
                        status = CacheStatus.HIT;
                        steps.add("1. Redis GET " + key + " -> HIT (" + round2(redisLatency[0]) + "ms, TTL=" + ttlRemaining + "s)");
                        steps.add("2. Deserialized JSON payload & returned without DB query");
                    } else {
                        // Corrupted entry fallback
                        steps.add("1. Redis GET " + key + " -> CORRUPT_JSON; falling back to PostgreSQL");
                        FetchResult fetched = fetchFromDbAndPopulateCache(id, key, config, strategy, steps, redisLatency);
                        product = fetched.product();
                        dbLatency = fetched.dbLatencyMs();
                        dbQueried = true;
                        ttlRemaining = fetched.ttlRemaining();
                        status = CacheStatus.MISS;
                    }
                }
            } else {
                steps.add("1. Redis GET " + key + " -> MISS (" + round2(redisLatency[0]) + "ms)");
                if (useStampedeLock) {
                    ReentrantLock lock = keyLocks.computeIfAbsent(key, k -> new ReentrantLock());
                    steps.add("2. Stampede protection enabled: acquiring per-key mutex for " + key);
                    lock.lock();
                    try {
                        Optional<String> secondRead = redisCacheService.getRawWithTiming(key, redisLatency);
                        if (secondRead.isPresent()) {
                            String raw = secondRead.get();
                            if (RedisCacheService.NULL_SENTINEL.equals(raw)) {
                                ttlRemaining = redisCacheService.getTtlSeconds(key);
                                status = CacheStatus.NULL_HIT;
                                steps.add("3. Double-check Redis GET " + key + " -> NULL_HIT (coalesced)");
                            } else {
                                product = redisCacheService.deserialize(raw, ProductDto.class).orElse(null);
                                ttlRemaining = redisCacheService.getTtlSeconds(key);
                                status = CacheStatus.STAMPEDE_COALESCED;
                                steps.add("3. Double-check Redis GET " + key + " -> STAMPEDE_COALESCED (reused value loaded by lock winner)");
                            }
                        } else {
                            FetchResult fetched = fetchFromDbAndPopulateCache(id, key, config, strategy, steps, redisLatency);
                            product = fetched.product();
                            dbLatency = fetched.dbLatencyMs();
                            dbQueried = true;
                            ttlRemaining = fetched.ttlRemaining();
                            status = CacheStatus.MISS;
                        }
                    } finally {
                        lock.unlock();
                    }
                } else {
                    FetchResult fetched = fetchFromDbAndPopulateCache(id, key, config, strategy, steps, redisLatency);
                    product = fetched.product();
                    dbLatency = fetched.dbLatencyMs();
                    dbQueried = true;
                    ttlRemaining = fetched.ttlRemaining();
                    status = CacheStatus.MISS;
                }
            }
        }

        double totalMs = RedisCacheService.elapsedMs(reqStart);
        steps.add("Total request latency: " + totalMs + "ms");
        metricsService.recordRequest("GET " + key, status, totalMs, dbQueried);

        RequestTrace trace = new RequestTrace(
                requestId,
                "GET_PRODUCT",
                key,
                status,
                strategy,
                totalMs,
                dbLatency,
                round2(redisLatency[0]),
                dbQueried,
                ttlRemaining,
                Instant.now(),
                steps
        );
        return new ApiTraceResponse<>(product, trace);
    }

    public ApiTraceResponse<ProductDto> createProduct(CreateProductRequest request) {
        long reqStart = System.nanoTime();
        String requestId = newRequestId();
        CacheConfigDto config = configService.getConfig();
        CacheStrategy strategy = CacheStrategy.fromString(config.strategy());
        List<String> steps = new ArrayList<>();
        double[] redisLatency = new double[1];
        Long ttlRemaining = null;

        Product entity = new Product(
                request.sku().trim(),
                request.name().trim(),
                request.category().trim(),
                request.description().trim(),
                request.price(),
                request.stock()
        );

        long dbStart = System.nanoTime();
        simulateDbLatency(config.simulatedDbLatencyMs());
        Product saved = productRepository.save(entity);
        double dbLatency = RedisCacheService.elapsedMs(dbStart);
        ProductDto dto = ProductDto.fromEntity(saved);
        String key = RedisCacheService.productKey(dto.id());
        metricsService.recordCommand("POSTGRES", "INSERT INTO products sku=" + dto.sku(), "id=" + dto.id(), dbLatency);
        steps.add("1. PostgreSQL INSERT product id=" + dto.id() + " (" + dbLatency + "ms)");

        CacheStatus status;
        if (!config.cacheEnabled()) {
            status = CacheStatus.BYPASSED;
            steps.add("2. Cache disabled globally; skipped Redis update");
        } else {
            boolean deletedList = redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
            steps.add("2. Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY + " -> " + (deletedList ? "1" : "0"));

            if (strategy == CacheStrategy.WRITE_THROUGH) {
                double setMs = redisCacheService.setJson(key, dto, config.ttlSeconds());
                redisLatency[0] += setMs;
                ttlRemaining = (long) config.ttlSeconds();
                status = CacheStatus.WRITE_THROUGH;
                steps.add("3. Write-Through: Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
            } else if (strategy == CacheStrategy.WRITE_AROUND) {
                status = CacheStatus.WRITE_AROUND;
                steps.add("3. Write-Around: skipped caching " + key + " (will load on first read)");
            } else if (strategy == CacheStrategy.WRITE_BEHIND) {
                double setMs = redisCacheService.setJson(key, dto, config.ttlSeconds());
                redisLatency[0] += setMs;
                ttlRemaining = (long) config.ttlSeconds();
                status = CacheStatus.WRITE_BEHIND;
                steps.add("3. Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
            } else {
                status = CacheStatus.INVALIDATED;
                steps.add("3. Strategy " + strategy + ": invalidated list cache; item will populate on next read");
            }
        }

        double totalMs = RedisCacheService.elapsedMs(reqStart);
        metricsService.recordRequest("POST products", status, totalMs, true);

        RequestTrace trace = new RequestTrace(
                requestId,
                "CREATE_PRODUCT",
                key,
                status,
                strategy,
                totalMs,
                dbLatency,
                round2(redisLatency[0]),
                true,
                ttlRemaining,
                Instant.now(),
                steps
        );
        return new ApiTraceResponse<>(dto, trace);
    }

    public ApiTraceResponse<ProductDto> updateProduct(Long id, UpdateProductRequest request) {
        long reqStart = System.nanoTime();
        String requestId = newRequestId();
        CacheConfigDto config = configService.getConfig();
        CacheStrategy strategy = CacheStrategy.fromString(config.strategy());
        String key = RedisCacheService.productKey(id);
        List<String> steps = new ArrayList<>();
        double[] redisLatency = new double[1];
        double dbLatency = 0.0;
        boolean dbQueried = false;
        Long ttlRemaining = null;
        CacheStatus status;

        if (config.cacheEnabled() && strategy == CacheStrategy.WRITE_BEHIND) {
            PendingWriteBehind pending = pendingWriteBehinds.get(id);
            ProductDto base = pending != null ? pending.payload() : null;
            if (base == null) {
                long dbStart = System.nanoTime();
                Optional<Product> existingOpt = productRepository.findById(id);
                dbLatency = RedisCacheService.elapsedMs(dbStart);
                dbQueried = true;
                metricsService.recordCommand("POSTGRES", "SELECT * FROM products WHERE id=" + id + " (existence check)",
                        existingOpt.isPresent() ? "1 row" : "NOT_FOUND", dbLatency);
                if (existingOpt.isEmpty()) {
                    double totalMs = RedisCacheService.elapsedMs(reqStart);
                    steps.add("1. Product id=" + id + " not found in PostgreSQL");
                    metricsService.recordRequest("PUT " + key, CacheStatus.MISS, totalMs, true);
                    return new ApiTraceResponse<>(null, new RequestTrace(
                            requestId, "UPDATE_PRODUCT", key, CacheStatus.MISS, strategy,
                            totalMs, dbLatency, 0.0, true, null, Instant.now(), steps
                    ));
                }
                base = ProductDto.fromEntity(existingOpt.get());
            }

            ProductDto updated = new ProductDto(
                    base.id(),
                    base.sku(),
                    request.name().trim(),
                    request.category().trim(),
                    request.description().trim(),
                    request.price(),
                    request.stock(),
                    Instant.now()
            );

            double setMs = redisCacheService.setJson(key, updated, config.ttlSeconds());
            redisLatency[0] += setMs;
            ttlRemaining = (long) config.ttlSeconds();
            redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
            scheduleWriteBehindFlush(id, updated, config.writeBehindDelayMs(), config.simulatedDbLatencyMs());

            status = CacheStatus.WRITE_BEHIND;
            steps.add("1. Write-Behind: Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
            steps.add("2. Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY + " (list cache invalidated)");
            steps.add("3. Scheduled async PostgreSQL flush in " + config.writeBehindDelayMs() + "ms");

            double totalMs = RedisCacheService.elapsedMs(reqStart);
            metricsService.recordRequest("PUT " + key, status, totalMs, dbQueried);

            return new ApiTraceResponse<>(updated, new RequestTrace(
                    requestId, "UPDATE_PRODUCT", key, status, strategy,
                    totalMs, dbLatency, round2(redisLatency[0]), dbQueried, ttlRemaining, Instant.now(), steps
            ));
        }

        // Synchronous DB update paths
        cancelPendingWriteBehind(id);
        long dbStart = System.nanoTime();
        simulateDbLatency(config.simulatedDbLatencyMs());
        Optional<Product> existingOpt = productRepository.findById(id);
        if (existingOpt.isEmpty()) {
            dbLatency = RedisCacheService.elapsedMs(dbStart);
            metricsService.recordCommand("POSTGRES", "UPDATE products WHERE id=" + id, "NOT_FOUND", dbLatency);
            double totalMs = RedisCacheService.elapsedMs(reqStart);
            steps.add("1. PostgreSQL lookup id=" + id + " -> NOT_FOUND (" + dbLatency + "ms)");
            metricsService.recordRequest("PUT " + key, CacheStatus.MISS, totalMs, true);
            return new ApiTraceResponse<>(null, new RequestTrace(
                    requestId, "UPDATE_PRODUCT", key, CacheStatus.MISS, strategy,
                    totalMs, dbLatency, 0.0, true, null, Instant.now(), steps
            ));
        }

        Product entity = existingOpt.get();
        entity.setName(request.name().trim());
        entity.setCategory(request.category().trim());
        entity.setDescription(request.description().trim());
        entity.setPrice(request.price());
        entity.setStock(request.stock());
        entity.setUpdatedAt(Instant.now());
        Product saved = productRepository.save(entity);
        dbLatency = RedisCacheService.elapsedMs(dbStart);
        dbQueried = true;
        ProductDto updated = ProductDto.fromEntity(saved);
        metricsService.recordCommand("POSTGRES", "UPDATE products SET ... WHERE id=" + id, "1 row", dbLatency);
        steps.add("1. PostgreSQL UPDATE products WHERE id=" + id + " (" + dbLatency + "ms)");

        if (!config.cacheEnabled()) {
            status = CacheStatus.BYPASSED;
            steps.add("2. Cache disabled globally; skipped Redis update/invalidation");
        } else {
            switch (strategy) {
                case WRITE_THROUGH -> {
                    double setMs = redisCacheService.setJson(key, updated, config.ttlSeconds());
                    redisLatency[0] += setMs;
                    ttlRemaining = (long) config.ttlSeconds();
                    redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
                    status = CacheStatus.WRITE_THROUGH;
                    steps.add("2. Write-Through: Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
                    steps.add("3. Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY);
                }
                case WRITE_AROUND -> {
                    boolean delItem = redisCacheService.deleteWithTiming(key, redisLatency);
                    boolean delList = redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
                    status = CacheStatus.WRITE_AROUND;
                    steps.add("2. Write-Around: skipped cache populate; Redis DEL " + key + " (" + (delItem ? "1" : "0") + ") to prevent stale read");
                    steps.add("3. Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY + " (" + (delList ? "1" : "0") + ")");
                }
                default -> {
                    boolean delItem = redisCacheService.deleteWithTiming(key, redisLatency);
                    boolean delList = redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
                    status = CacheStatus.INVALIDATED;
                    steps.add("2. Cache invalidation (" + strategy + "): Redis DEL " + key + " (" + (delItem ? "1" : "0") + ")");
                    steps.add("3. Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY + " (" + (delList ? "1" : "0") + ")");
                }
            }
        }

        double totalMs = RedisCacheService.elapsedMs(reqStart);
        metricsService.recordRequest("PUT " + key, status, totalMs, dbQueried);

        return new ApiTraceResponse<>(updated, new RequestTrace(
                requestId, "UPDATE_PRODUCT", key, status, strategy,
                totalMs, dbLatency, round2(redisLatency[0]), dbQueried, ttlRemaining, Instant.now(), steps
        ));
    }

    public ApiTraceResponse<Void> deleteProduct(Long id) {
        long reqStart = System.nanoTime();
        String requestId = newRequestId();
        CacheConfigDto config = configService.getConfig();
        CacheStrategy strategy = CacheStrategy.fromString(config.strategy());
        String key = RedisCacheService.productKey(id);
        List<String> steps = new ArrayList<>();
        double[] redisLatency = new double[1];

        boolean cancelledPending = cancelPendingWriteBehind(id);
        if (cancelledPending) {
            steps.add("1. Cancelled pending Write-Behind async flush for " + key);
        }

        long dbStart = System.nanoTime();
        simulateDbLatency(config.simulatedDbLatencyMs());
        boolean exists = productRepository.existsById(id);
        if (!exists) {
            double dbLatency = RedisCacheService.elapsedMs(dbStart);
            metricsService.recordCommand("POSTGRES", "DELETE FROM products WHERE id=" + id, "NOT_FOUND", dbLatency);
            double totalMs = RedisCacheService.elapsedMs(reqStart);
            steps.add("PostgreSQL DELETE id=" + id + " -> NOT_FOUND (" + dbLatency + "ms)");
            metricsService.recordRequest("DELETE " + key, CacheStatus.MISS, totalMs, true);
            return new ApiTraceResponse<>(null, new RequestTrace(
                    requestId, "DELETE_PRODUCT", key, CacheStatus.MISS, strategy,
                    totalMs, dbLatency, 0.0, true, null, Instant.now(), steps
            ));
        }

        productRepository.deleteById(id);
        double dbLatency = RedisCacheService.elapsedMs(dbStart);
        metricsService.recordCommand("POSTGRES", "DELETE FROM products WHERE id=" + id, "1 deleted", dbLatency);
        steps.add("PostgreSQL DELETE id=" + id + " (" + dbLatency + "ms)");

        boolean delItem = redisCacheService.deleteWithTiming(key, redisLatency);
        boolean delList = redisCacheService.deleteWithTiming(RedisCacheService.ALL_PRODUCTS_KEY, redisLatency);
        steps.add("Redis DEL " + key + " -> " + (delItem ? "1" : "0"));
        steps.add("Redis DEL " + RedisCacheService.ALL_PRODUCTS_KEY + " -> " + (delList ? "1" : "0"));

        double totalMs = RedisCacheService.elapsedMs(reqStart);
        metricsService.recordRequest("DELETE " + key, CacheStatus.INVALIDATED, totalMs, true);

        return new ApiTraceResponse<>(null, new RequestTrace(
                requestId, "DELETE_PRODUCT", key, CacheStatus.INVALIDATED, strategy,
                totalMs, dbLatency, round2(redisLatency[0]), true, null, Instant.now(), steps
        ));
    }

    public WarmCacheResponse warmCache() {
        long start = System.nanoTime();
        CacheConfigDto config = configService.getConfig();
        List<ProductDto> products = overlayPendingWriteBehinds(queryAllProductsFromDb(0));
        metricsService.recordDbQuery();
        metricsService.recordCommand("POSTGRES", "SELECT * FROM products (warm cache)", products.size() + " rows", RedisCacheService.elapsedMs(start));

        int warmed = 0;
        for (ProductDto dto : products) {
            redisCacheService.setJson(RedisCacheService.productKey(dto.id()), dto, config.ttlSeconds());
            warmed++;
        }
        redisCacheService.setJson(RedisCacheService.ALL_PRODUCTS_KEY, products, config.ttlSeconds());
        warmed++;

        double latencyMs = RedisCacheService.elapsedMs(start);
        metricsService.recordCommand("SYSTEM", "WARM_CACHE", warmed + " keys loaded (TTL=" + config.ttlSeconds() + "s)", latencyMs);
        return new WarmCacheResponse(warmed, latencyMs);
    }

    public FlushCacheResponse flushCache() {
        long flushed = redisCacheService.flushAppKeys();
        return new FlushCacheResponse(flushed);
    }

    public ProductDto readDirectFromDb(Long id) {
        CacheConfigDto config = configService.getConfig();
        long start = System.nanoTime();
        ProductDto dto = queryProductByIdFromDb(id, config.simulatedDbLatencyMs()).orElse(null);
        double dbMs = RedisCacheService.elapsedMs(start);
        metricsService.recordDbQuery();
        metricsService.recordCommand("POSTGRES", "SELECT * FROM products WHERE id=" + id + " (direct/benchmark)",
                dto != null ? "1 row" : "NOT_FOUND", dbMs);
        return dto;
    }

    private FetchResult fetchFromDbAndPopulateCache(Long id,
                                                    String key,
                                                    CacheConfigDto config,
                                                    CacheStrategy strategy,
                                                    List<String> steps,
                                                    double[] redisLatency) {
        long dbStart = System.nanoTime();
        ProductDto product = queryProductByIdFromDb(id, config.simulatedDbLatencyMs()).orElse(null);
        double dbLatency = RedisCacheService.elapsedMs(dbStart);
        metricsService.recordCommand("POSTGRES", "SELECT * FROM products WHERE id=" + id,
                product != null ? "1 row" : "NOT_FOUND", dbLatency);

        String loaderLabel = strategy == CacheStrategy.READ_THROUGH ? "Read-Through loader" : "PostgreSQL";
        steps.add(loaderLabel + " SELECT WHERE id=" + id + " -> " + (product != null ? "FOUND" : "NOT_FOUND") + " (" + dbLatency + "ms)");

        Long ttlRemaining = null;
        if (product != null) {
            double setMs = redisCacheService.setJson(key, product, config.ttlSeconds());
            redisLatency[0] += setMs;
            ttlRemaining = (long) config.ttlSeconds();
            steps.add("Redis SETEX " + key + " " + config.ttlSeconds() + "s (" + setMs + "ms)");
        } else if (config.nullCachingEnabled()) {
            long nullTtl = Math.max(1, Math.min(config.ttlSeconds(), 60));
            double setMs = redisCacheService.setNullSentinel(key, nullTtl);
            redisLatency[0] += setMs;
            ttlRemaining = nullTtl;
            steps.add("Null caching enabled: Redis SETEX " + key + " " + nullTtl + "s __NULL__ (" + setMs + "ms)");
        } else {
            steps.add("Null caching disabled: missing id=" + id + " was NOT cached");
        }
        return new FetchResult(product, dbLatency, ttlRemaining);
    }

    private record FetchResult(ProductDto product, double dbLatencyMs, Long ttlRemaining) {
    }

    private void scheduleWriteBehindFlush(Long id, ProductDto payload, int delayMs, int simulatedDbLatencyMs) {
        long generation = writeBehindGen.incrementAndGet();
        metricsService.incrementPendingWriteBehind();

        ScheduledFuture<?> future = writeBehindExecutor.schedule(() -> {
            long flushStart = System.nanoTime();
            try {
                PendingWriteBehind current = pendingWriteBehinds.get(id);
                if (current == null || current.generation() != generation) {
                    return;
                }
                simulateDbLatency(simulatedDbLatencyMs);
                Optional<Product> existing = productRepository.findById(id);
                if (existing.isPresent()) {
                    Product entity = existing.get();
                    entity.setName(payload.name());
                    entity.setCategory(payload.category());
                    entity.setDescription(payload.description());
                    entity.setPrice(payload.price());
                    entity.setStock(payload.stock());
                    entity.setUpdatedAt(payload.updatedAt());
                    productRepository.save(entity);
                    double flushMs = RedisCacheService.elapsedMs(flushStart);
                    metricsService.recordDbQuery();
                    metricsService.recordCommand("POSTGRES", "ASYNC FLUSH UPDATE products id=" + id, "COMMITTED", flushMs);
                } else {
                    double flushMs = RedisCacheService.elapsedMs(flushStart);
                    metricsService.recordCommand("POSTGRES", "ASYNC FLUSH UPDATE products id=" + id, "SKIPPED (DELETED)", flushMs);
                }
                pendingWriteBehinds.remove(id, current);
            } catch (Exception ex) {
                double flushMs = RedisCacheService.elapsedMs(flushStart);
                log.warn("Async Write-Behind flush failed for product id={}: {}", id, ex.getMessage());
                metricsService.recordCommand("POSTGRES", "ASYNC FLUSH UPDATE products id=" + id, "ERROR: " + ex.getMessage(), flushMs);
            } finally {
                metricsService.decrementPendingWriteBehind();
            }
        }, delayMs, TimeUnit.MILLISECONDS);

        PendingWriteBehind newEntry = new PendingWriteBehind(generation, payload, future);
        PendingWriteBehind previous = pendingWriteBehinds.put(id, newEntry);
        if (previous != null && previous.future().cancel(false)) {
            metricsService.decrementPendingWriteBehind();
        }
    }

    private boolean cancelPendingWriteBehind(Long id) {
        PendingWriteBehind removed = pendingWriteBehinds.remove(id);
        if (removed != null) {
            if (removed.future().cancel(false)) {
                metricsService.decrementPendingWriteBehind();
            }
            return true;
        }
        return false;
    }

    private List<ProductDto> overlayPendingWriteBehinds(List<ProductDto> baseList) {
        if (pendingWriteBehinds.isEmpty()) {
            return baseList;
        }
        Map<Long, ProductDto> byId = new LinkedHashMap<>();
        for (ProductDto dto : baseList) {
            byId.put(dto.id(), dto);
        }
        for (Map.Entry<Long, PendingWriteBehind> entry : pendingWriteBehinds.entrySet()) {
            byId.put(entry.getKey(), entry.getValue().payload());
        }
        List<ProductDto> merged = new ArrayList<>(byId.values());
        merged.sort(Comparator.comparing(ProductDto::id));
        return merged;
    }

    private List<ProductDto> queryAllProductsFromDb(int simulatedDbLatencyMs) {
        simulateDbLatency(simulatedDbLatencyMs);
        return productRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(ProductDto::fromEntity)
                .toList();
    }

    private Optional<ProductDto> queryProductByIdFromDb(Long id, int simulatedDbLatencyMs) {
        simulateDbLatency(simulatedDbLatencyMs);
        return productRepository.findById(id).map(ProductDto::fromEntity);
    }

    private void simulateDbLatency(int delayMs) {
        if (delayMs <= 0) {
            return;
        }
        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    private String newRequestId() {
        return "req-" + UUID.randomUUID().toString().substring(0, 8);
    }

    private double round2(double value) {
        return MetricsService.round2(value);
    }
}
