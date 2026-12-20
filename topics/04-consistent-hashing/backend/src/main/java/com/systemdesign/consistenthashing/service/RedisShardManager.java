package com.systemdesign.consistenthashing.service;

import com.systemdesign.consistenthashing.config.ShardProperties;
import io.lettuce.core.ClientOptions;
import io.lettuce.core.SocketOptions;
import io.lettuce.core.TimeoutOptions;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Manages explicit LettuceConnectionFactory + StringRedisTemplate handles per Redis shard.
 */
@Component
public class RedisShardManager {

    private static final Logger log = LoggerFactory.getLogger(RedisShardManager.class);

    public record ShardHandle(
            ShardProperties.ShardDefinition definition,
            LettuceConnectionFactory factory,
            StringRedisTemplate template
    ) {
    }

    public record PingResult(boolean up, long keyCount, double latencyMs, String error) {
    }

    private final ShardProperties properties;
    private final Map<String, ShardHandle> handles = new LinkedHashMap<>();

    public RedisShardManager(ShardProperties properties) {
        this.properties = properties;
    }

    @PostConstruct
    public void init() {
        for (ShardProperties.ShardDefinition def : properties.getShards()) {
            RedisStandaloneConfiguration redisConfig = new RedisStandaloneConfiguration(def.getHost(), def.getPort());

            SocketOptions socketOptions = SocketOptions.builder()
                    .connectTimeout(Duration.ofMillis(900))
                    .build();
            ClientOptions clientOptions = ClientOptions.builder()
                    .socketOptions(socketOptions)
                    .timeoutOptions(TimeoutOptions.enabled(Duration.ofMillis(1200)))
                    .autoReconnect(true)
                    .build();
            LettuceClientConfiguration clientConfig = LettuceClientConfiguration.builder()
                    .clientOptions(clientOptions)
                    .commandTimeout(Duration.ofMillis(1200))
                    .build();

            LettuceConnectionFactory factory = new LettuceConnectionFactory(redisConfig, clientConfig);
            factory.afterPropertiesSet();
            StringRedisTemplate template = new StringRedisTemplate(factory);
            template.afterPropertiesSet();
            handles.put(def.getId(), new ShardHandle(def, factory, template));
            log.info("Configured Redis shard handle {} -> {}:{}", def.getId(), def.getHost(), def.getPort());
        }
    }

    @PreDestroy
    public void shutdown() {
        for (ShardHandle handle : handles.values()) {
            try {
                handle.factory().destroy();
            } catch (Exception ex) {
                log.debug("Error closing shard {}: {}", handle.definition().getId(), ex.getMessage());
            }
        }
    }

    public List<ShardProperties.ShardDefinition> getDefinitions() {
        List<ShardProperties.ShardDefinition> defs = new ArrayList<>();
        for (ShardHandle h : handles.values()) {
            defs.add(h.definition());
        }
        return defs;
    }

    public ShardProperties.ShardDefinition getDefinition(String shardId) {
        ShardHandle h = handles.get(shardId);
        return h != null ? h.definition() : null;
    }

    public boolean exists(String shardId) {
        return handles.containsKey(shardId);
    }

    public PingResult ping(String shardId) {
        ShardHandle h = requireHandle(shardId);
        long start = System.nanoTime();
        try {
            String pong = h.template().execute((RedisConnection conn) -> conn.ping());
            if (pong == null || !pong.equalsIgnoreCase("PONG")) {
                return new PingResult(false, 0, elapsedMs(start), "Unexpected PING reply: " + pong);
            }
            Long dbSize = h.template().execute((RedisConnection conn) -> conn.serverCommands().dbSize());
            return new PingResult(true, dbSize != null ? dbSize : 0L, elapsedMs(start), null);
        } catch (Exception ex) {
            return new PingResult(false, 0, elapsedMs(start), conciseError(ex));
        }
    }

    public void set(String shardId, String key, String value) {
        ShardHandle h = requireHandle(shardId);
        h.template().opsForValue().set(key, value);
    }

    public String get(String shardId, String key) {
        ShardHandle h = requireHandle(shardId);
        return h.template().opsForValue().get(key);
    }

    public boolean delete(String shardId, String key) {
        ShardHandle h = requireHandle(shardId);
        Boolean removed = h.template().delete(key);
        return Boolean.TRUE.equals(removed);
    }

    public long keyCount(String shardId) {
        ShardHandle h = requireHandle(shardId);
        try {
            Long dbSize = h.template().execute((RedisConnection conn) -> conn.serverCommands().dbSize());
            return dbSize != null ? dbSize : 0L;
        } catch (Exception ex) {
            log.debug("keyCount failed on {}: {}", shardId, conciseError(ex));
            return 0L;
        }
    }

    public List<String> scanAllKeys(String shardId, int maxKeys) {
        ShardHandle h = requireHandle(shardId);
        List<String> keys = new ArrayList<>();
        try {
            h.template().execute((RedisConnection conn) -> {
                ScanOptions options = ScanOptions.scanOptions().match("*").count(250).build();
                try (Cursor<byte[]> cursor = conn.keyCommands().scan(options)) {
                    while (cursor.hasNext() && keys.size() < maxKeys) {
                        keys.add(new String(cursor.next(), StandardCharsets.UTF_8));
                    }
                }
                return null;
            });
            Collections.sort(keys);
        } catch (Exception ex) {
            log.debug("scanAllKeys failed on {}: {}", shardId, conciseError(ex));
        }
        return keys;
    }

    public long flushShard(String shardId) {
        ShardHandle h = requireHandle(shardId);
        long before = keyCount(shardId);
        h.template().execute((RedisConnection conn) -> {
            conn.serverCommands().flushDb();
            return null;
        });
        return before;
    }

    private ShardHandle requireHandle(String shardId) {
        ShardHandle h = handles.get(shardId);
        if (h == null) {
            throw new IllegalArgumentException("Unknown shard: " + shardId);
        }
        return h;
    }

    private static double elapsedMs(long startNano) {
        return Math.round(((System.nanoTime() - startNano) / 1_000_000.0) * 100.0) / 100.0;
    }

    private static String conciseError(Exception ex) {
        String msg = ex.getMessage();
        if (msg == null || msg.isBlank()) {
            return ex.getClass().getSimpleName();
        }
        int nl = msg.indexOf('\n');
        String first = nl > 0 ? msg.substring(0, nl) : msg;
        return first.length() > 140 ? first.substring(0, 140) : first;
    }
}
