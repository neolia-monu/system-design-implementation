package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.RedisKeyInfo;
import com.systemdesign.ratelimiting.model.RedisKeyInfo.RedisKeysResponse;
import org.springframework.data.redis.connection.DataType;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Service
public class RedisInspectorService {

    private static final int MAX_KEYS = 100;
    private final StringRedisTemplate redisTemplate;
    private final MetricsService metricsService;

    public RedisInspectorService(StringRedisTemplate redisTemplate, MetricsService metricsService) {
        this.redisTemplate = redisTemplate;
        this.metricsService = metricsService;
    }

    public boolean ping() {
        try {
            String pong = redisTemplate.execute((RedisConnection conn) -> conn.ping());
            return "PONG".equalsIgnoreCase(pong);
        } catch (Exception e) {
            return false;
        }
    }

    public RedisKeysResponse inspectKeys() {
        long startNs = System.nanoTime();
        Set<String> keySet = new LinkedHashSet<>();
        scanPrefix("rl:*", keySet);
        scanPrefix("exp:*", keySet);

        List<RedisKeyInfo> infos = new ArrayList<>();
        for (String key : keySet) {
            if (infos.size() >= MAX_KEYS) break;
            infos.add(describeKey(key));
        }
        infos.sort(Comparator.comparing(RedisKeyInfo::key));

        String memHuman = "0B";
        long memBytes = 0L;
        try {
            Properties memProps = redisTemplate.execute((RedisConnection conn) -> conn.serverCommands().info("memory"));
            if (memProps != null) {
                memHuman = memProps.getProperty("used_memory_human", "0B");
                memBytes = Long.parseLong(memProps.getProperty("used_memory", "0"));
            }
        } catch (Exception ignored) {
            // Keep default values when INFO is unavailable
        }

        double ms = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 100.0) / 100.0;
        metricsService.recordCommand("SCAN 0 MATCH rl:*|exp:*", "*", "keys=" + infos.size(), ms);
        return new RedisKeysResponse(infos.size(), memHuman, memBytes, infos);
    }

    public int flushLabKeys() {
        long startNs = System.nanoTime();
        Set<String> keys = new LinkedHashSet<>();
        scanPrefix("rl:*", keys);
        scanPrefix("exp:*", keys);

        int deleted = 0;
        if (!keys.isEmpty()) {
            Long count = redisTemplate.delete(keys);
            deleted = count == null ? 0 : count.intValue();
        }
        double ms = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 100.0) / 100.0;
        metricsService.recordCommand("UNLINK/DEL rl:* exp:*", "*", "deleted=" + deleted, ms);
        return deleted;
    }

    private void scanPrefix(String pattern, Set<String> out) {
        redisTemplate.execute((RedisConnection conn) -> {
            ScanOptions options = ScanOptions.scanOptions().match(pattern).count(100).build();
            try (Cursor<byte[]> cursor = conn.keyCommands().scan(options)) {
                while (cursor.hasNext() && out.size() < MAX_KEYS) {
                    out.add(new String(cursor.next(), StandardCharsets.UTF_8));
                }
            }
            return null;
        });
    }

    private RedisKeyInfo describeKey(String key) {
        try {
            DataType type = redisTemplate.type(key);
            String typeName = type == null ? "none" : type.code();
            Long ttlObj = redisTemplate.getExpire(key, TimeUnit.SECONDS);
            long ttl = ttlObj == null ? -1L : ttlObj;

            long size = 0L;
            String preview = "";
            if (type == DataType.HASH) {
                Map<Object, Object> entries = redisTemplate.opsForHash().entries(key);
                size = entries.size();
                preview = entries.toString();
            } else if (type == DataType.ZSET) {
                Long card = redisTemplate.opsForZSet().zCard(key);
                size = card == null ? 0L : card;
                Set<TypedTuple<String>> sample = redisTemplate.opsForZSet().rangeWithScores(key, 0, 4);
                if (sample != null) {
                    List<String> parts = new ArrayList<>();
                    for (TypedTuple<String> t : sample) {
                        parts.add(t.getScore() != null ? String.valueOf(t.getScore().longValue()) : "?");
                    }
                    preview = "ts=" + parts + (size > 5 ? " (+" + (size - 5) + " more)" : "");
                }
            } else if (type == DataType.STRING) {
                String val = redisTemplate.opsForValue().get(key);
                size = val == null ? 0L : val.length();
                preview = val == null ? "" : val;
            } else {
                preview = "(" + typeName + ")";
            }

            if (preview.length() > 140) {
                preview = preview.substring(0, 140) + "...";
            }
            return new RedisKeyInfo(key, typeName, ttl, size, preview);
        } catch (Exception e) {
            return new RedisKeyInfo(key, "error", -1L, 0L, e.getMessage());
        }
    }
}
