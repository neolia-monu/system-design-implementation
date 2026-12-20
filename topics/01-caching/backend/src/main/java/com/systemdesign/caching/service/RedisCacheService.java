package com.systemdesign.caching.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.systemdesign.caching.dto.CacheKeyInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.DataType;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Service
public class RedisCacheService {

    private static final Logger log = LoggerFactory.getLogger(RedisCacheService.class);
    public static final String NULL_SENTINEL = "__NULL__";
    public static final String ALL_PRODUCTS_KEY = "products:all";
    public static final String PRODUCT_KEY_PREFIX = "product:";
    private static final int VALUE_PREVIEW_LIMIT = 140;

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final MetricsService metricsService;

    public RedisCacheService(StringRedisTemplate redisTemplate,
                             ObjectMapper objectMapper,
                             MetricsService metricsService) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.metricsService = metricsService;
    }

    public static String productKey(long id) {
        return PRODUCT_KEY_PREFIX + id;
    }

    public Optional<String> getRaw(String key) {
        long start = System.nanoTime();
        try {
            String value = redisTemplate.opsForValue().get(key);
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            String result = value == null ? "MISS" : (NULL_SENTINEL.equals(value) ? "NULL_HIT" : "HIT");
            metricsService.recordCommand("REDIS", "GET " + key, result, ms);
            return Optional.ofNullable(value);
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            metricsService.recordCommand("REDIS", "GET " + key, "ERROR: " + ex.getMessage(), ms);
            log.warn("Redis GET failed for key {}: {}", key, ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<String> getRawWithTiming(String key, double[] latencyOut) {
        long start = System.nanoTime();
        try {
            String value = redisTemplate.opsForValue().get(key);
            double ms = elapsedMs(start);
            latencyOut[0] += ms;
            metricsService.recordRedisOp();
            String result = value == null ? "MISS" : (NULL_SENTINEL.equals(value) ? "NULL_HIT" : "HIT");
            metricsService.recordCommand("REDIS", "GET " + key, result, ms);
            return Optional.ofNullable(value);
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            latencyOut[0] += ms;
            metricsService.recordCommand("REDIS", "GET " + key, "ERROR: " + ex.getMessage(), ms);
            log.warn("Redis GET failed for key {}: {}", key, ex.getMessage());
            return Optional.empty();
        }
    }

    public double setJson(String key, Object value, long ttlSeconds) {
        long start = System.nanoTime();
        try {
            String json = objectMapper.writeValueAsString(value);
            redisTemplate.opsForValue().set(key, json, Duration.ofSeconds(Math.max(1, ttlSeconds)));
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            metricsService.recordCommand("REDIS", "SETEX " + key + " " + Math.max(1, ttlSeconds) + "s", "OK (" + json.getBytes(StandardCharsets.UTF_8).length + "B)", ms);
            return ms;
        } catch (JsonProcessingException ex) {
            double ms = elapsedMs(start);
            log.error("Failed to serialize value for Redis key {}: {}", key, ex.getMessage());
            metricsService.recordCommand("SYSTEM", "SERIALIZE " + key, "ERROR", ms);
            return ms;
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            log.warn("Redis SETEX failed for key {}: {}", key, ex.getMessage());
            metricsService.recordCommand("REDIS", "SETEX " + key + " " + Math.max(1, ttlSeconds) + "s", "ERROR: " + ex.getMessage(), ms);
            return ms;
        }
    }

    public double setNullSentinel(String key, long ttlSeconds) {
        long start = System.nanoTime();
        long effectiveTtl = Math.max(1, Math.min(ttlSeconds, 60));
        try {
            redisTemplate.opsForValue().set(key, NULL_SENTINEL, Duration.ofSeconds(effectiveTtl));
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            metricsService.recordCommand("REDIS", "SETEX " + key + " " + effectiveTtl + "s " + NULL_SENTINEL, "OK", ms);
            return ms;
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            log.warn("Redis SETEX null sentinel failed for key {}: {}", key, ex.getMessage());
            metricsService.recordCommand("REDIS", "SETEX " + key + " " + effectiveTtl + "s " + NULL_SENTINEL, "ERROR: " + ex.getMessage(), ms);
            return ms;
        }
    }

    public boolean delete(String key) {
        return deleteWithTiming(key, new double[1]);
    }

    public boolean deleteWithTiming(String key, double[] latencyOut) {
        long start = System.nanoTime();
        try {
            Boolean deleted = redisTemplate.delete(key);
            double ms = elapsedMs(start);
            latencyOut[0] += ms;
            metricsService.recordRedisOp();
            boolean wasDeleted = Boolean.TRUE.equals(deleted);
            if (wasDeleted) {
                metricsService.recordEviction(1);
            }
            metricsService.recordCommand("REDIS", "DEL " + key, wasDeleted ? "1" : "0", ms);
            return wasDeleted;
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            latencyOut[0] += ms;
            log.warn("Redis DEL failed for key {}: {}", key, ex.getMessage());
            metricsService.recordCommand("REDIS", "DEL " + key, "ERROR: " + ex.getMessage(), ms);
            return false;
        }
    }

    public Long getTtlSeconds(String key) {
        try {
            Long ttl = redisTemplate.getExpire(key, TimeUnit.SECONDS);
            return ttl != null ? ttl : -2L;
        } catch (Exception ex) {
            return -2L;
        }
    }

    public Optional<CacheKeyInfo> updateTtl(String key, long ttlSeconds) {
        long start = System.nanoTime();
        try {
            Boolean exists = redisTemplate.hasKey(key);
            if (!Boolean.TRUE.equals(exists)) {
                double ms = elapsedMs(start);
                metricsService.recordRedisOp();
                metricsService.recordCommand("REDIS", "EXPIRE " + key + " " + ttlSeconds, "0 (NOT_FOUND)", ms);
                return Optional.empty();
            }
            redisTemplate.expire(key, Duration.ofSeconds(Math.max(1, ttlSeconds)));
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            metricsService.recordCommand("REDIS", "EXPIRE " + key + " " + ttlSeconds, "1", ms);
            return Optional.ofNullable(inspectKey(key));
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            metricsService.recordCommand("REDIS", "EXPIRE " + key + " " + ttlSeconds, "ERROR: " + ex.getMessage(), ms);
            log.warn("Redis EXPIRE failed for key {}: {}", key, ex.getMessage());
            return Optional.empty();
        }
    }

    public List<CacheKeyInfo> listAppKeys() {
        Set<String> keys = scanAppKeys();
        if (keys.isEmpty()) {
            return Collections.emptyList();
        }
        List<CacheKeyInfo> result = new ArrayList<>();
        for (String key : keys) {
            CacheKeyInfo info = inspectKey(key);
            if (info != null) {
                result.add(info);
            }
        }
        result.sort(Comparator.comparing(CacheKeyInfo::key));
        return result;
    }

    public long flushAppKeys() {
        long start = System.nanoTime();
        Set<String> keys = scanAppKeys();
        if (keys.isEmpty()) {
            double ms = elapsedMs(start);
            metricsService.recordCommand("REDIS", "FLUSH_APP_KEYS (product:*, products:all)", "0 keys", ms);
            return 0L;
        }
        try {
            Long deleted = redisTemplate.delete(keys);
            long count = deleted != null ? deleted : 0L;
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            metricsService.recordEviction(count);
            metricsService.recordCommand("REDIS", "DEL " + keys.size() + " app keys", count + " deleted", ms);
            return count;
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            log.warn("Redis flushAppKeys failed: {}", ex.getMessage());
            metricsService.recordCommand("REDIS", "FLUSH_APP_KEYS", "ERROR: " + ex.getMessage(), ms);
            return 0L;
        }
    }

    public Set<String> scanAppKeys() {
        Set<String> found = new LinkedHashSet<>();
        try {
            scanPattern(PRODUCT_KEY_PREFIX + "*", found);
            Boolean hasAll = redisTemplate.hasKey(ALL_PRODUCTS_KEY);
            if (Boolean.TRUE.equals(hasAll)) {
                found.add(ALL_PRODUCTS_KEY);
            }
        } catch (Exception ex) {
            log.warn("Redis SCAN failed: {}", ex.getMessage());
        }
        return found;
    }

    private void scanPattern(String pattern, Set<String> target) {
        ScanOptions options = ScanOptions.scanOptions().match(pattern).count(100).build();
        try (Cursor<String> cursor = redisTemplate.scan(options)) {
            while (cursor.hasNext()) {
                target.add(cursor.next());
            }
        }
    }

    public CacheKeyInfo inspectKey(String key) {
        try {
            DataType dataType = redisTemplate.type(key);
            if (dataType == null || dataType == DataType.NONE) {
                return null;
            }
            Long ttl = redisTemplate.getExpire(key, TimeUnit.SECONDS);
            long ttlValue = ttl != null ? ttl : -2L;

            String typeName = dataType.code();
            String valuePreview = "";
            long sizeBytes = 0L;
            boolean isNullSentinel = false;

            if (dataType == DataType.STRING) {
                String value = redisTemplate.opsForValue().get(key);
                if (value != null) {
                    sizeBytes = value.getBytes(StandardCharsets.UTF_8).length;
                    isNullSentinel = NULL_SENTINEL.equals(value);
                    valuePreview = value.length() > VALUE_PREVIEW_LIMIT
                            ? value.substring(0, VALUE_PREVIEW_LIMIT) + "..."
                            : value;
                }
            }
            return new CacheKeyInfo(key, typeName, ttlValue, sizeBytes, valuePreview, isNullSentinel);
        } catch (Exception ex) {
            log.debug("Failed to inspect Redis key {}: {}", key, ex.getMessage());
            return null;
        }
    }

    public boolean configSet(String parameter, String value) {
        long start = System.nanoTime();
        try {
            redisTemplate.execute((RedisCallback<Void>) connection -> {
                connection.serverCommands().setConfig(parameter, value);
                return null;
            });
            double ms = elapsedMs(start);
            metricsService.recordRedisOp();
            metricsService.recordCommand("REDIS", "CONFIG SET " + parameter + " " + value, "OK", ms);
            return true;
        } catch (Exception ex) {
            double ms = elapsedMs(start);
            log.warn("Redis CONFIG SET {} {} failed (may be restricted): {}", parameter, value, ex.getMessage());
            metricsService.recordCommand("REDIS", "CONFIG SET " + parameter + " " + value, "WARN: " + ex.getMessage(), ms);
            return false;
        }
    }

    public boolean ping() {
        try {
            String reply = redisTemplate.execute((RedisCallback<String>) connection -> connection.ping());
            return reply != null && !reply.isBlank();
        } catch (Exception ex) {
            return false;
        }
    }

    public <T> Optional<T> deserialize(String json, Class<T> targetType) {
        try {
            return Optional.ofNullable(objectMapper.readValue(json, targetType));
        } catch (JsonProcessingException ex) {
            log.warn("Failed to deserialize JSON into {}: {}", targetType.getSimpleName(), ex.getMessage());
            return Optional.empty();
        }
    }

    public <T> Optional<T> deserialize(String json, TypeReference<T> typeRef) {
        try {
            return Optional.ofNullable(objectMapper.readValue(json, typeRef));
        } catch (JsonProcessingException ex) {
            log.warn("Failed to deserialize JSON collection: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public static double elapsedMs(long startNanos) {
        return MetricsService.round2((System.nanoTime() - startNanos) / 1_000_000.0);
    }
}
