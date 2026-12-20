package com.systemdesign.locking.service;

import com.systemdesign.locking.dto.ApiDtos.NodeHealthStatus;
import com.systemdesign.locking.dto.ApiDtos.RedisLockEntry;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

public class RedisLockNodeClient implements LockNodeClient {

    /**
     * Atomic acquire: SET key value NX PX leaseMs.
     * Returns 1 when lock was granted, 0 otherwise.
     */
    private static final DefaultRedisScript<Long> ACQUIRE_SCRIPT = new DefaultRedisScript<>(
            """
            local res = redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2])
            if res then
                return 1
            else
                return 0
            end
            """,
            Long.class
    );

    /**
     * Atomic compare-and-delete: deletes key ONLY when current value matches owner token.
     * Prevents deleting another client's lock after a GC pause or lease expiration.
     */
    private static final DefaultRedisScript<Long> RELEASE_SCRIPT = new DefaultRedisScript<>(
            """
            if redis.call('GET', KEYS[1]) == ARGV[1] then
                return redis.call('DEL', KEYS[1])
            else
                return 0
            end
            """,
            Long.class
    );

    /**
     * Atomic compare-and-pexpire (watchdog renewal): extends lease ONLY when caller still owns the lock.
     */
    private static final DefaultRedisScript<Long> RENEW_SCRIPT = new DefaultRedisScript<>(
            """
            if redis.call('GET', KEYS[1]) == ARGV[1] then
                return redis.call('PEXPIRE', KEYS[1], ARGV[2])
            else
                return 0
            end
            """,
            Long.class
    );

    private final int index;
    private final String name;
    private final String host;
    private final int port;
    private final StringRedisTemplate redisTemplate;
    private final AtomicBoolean partitioned = new AtomicBoolean(false);

    public RedisLockNodeClient(int index, String name, String host, int port, StringRedisTemplate redisTemplate) {
        this.index = index;
        this.name = name;
        this.host = host;
        this.port = port;
        this.redisTemplate = redisTemplate;
    }

    @Override
    public int getIndex() {
        return index;
    }

    @Override
    public String getName() {
        return name;
    }

    @Override
    public String getHost() {
        return host;
    }

    @Override
    public int getPort() {
        return port;
    }

    @Override
    public boolean isPartitioned() {
        return partitioned.get();
    }

    @Override
    public void setPartitioned(boolean partitioned) {
        this.partitioned.set(partitioned);
    }

    @Override
    public boolean acquire(String key, String value, long leaseMs) {
        if (partitioned.get()) {
            throw new IllegalStateException("Node " + name + " is simulated as network-partitioned");
        }
        Long result = redisTemplate.execute(ACQUIRE_SCRIPT, List.of(key), value, String.valueOf(leaseMs));
        return Long.valueOf(1L).equals(result);
    }

    @Override
    public boolean renew(String key, String value, long leaseMs) {
        if (partitioned.get()) {
            throw new IllegalStateException("Node " + name + " is simulated as network-partitioned");
        }
        Long result = redisTemplate.execute(RENEW_SCRIPT, List.of(key), value, String.valueOf(leaseMs));
        return Long.valueOf(1L).equals(result);
    }

    @Override
    public boolean release(String key, String value) {
        if (partitioned.get()) {
            throw new IllegalStateException("Node " + name + " is simulated as network-partitioned");
        }
        Long result = redisTemplate.execute(RELEASE_SCRIPT, List.of(key), value);
        return result != null && result > 0L;
    }

    @Override
    public NodeHealthStatus health() {
        boolean isPart = partitioned.get();
        try {
            String pong = redisTemplate.execute((RedisConnection connection) -> connection.ping());
            boolean reachable = "PONG".equalsIgnoreCase(pong);
            return new NodeHealthStatus(index, name, host, port, reachable, isPart, reachable && !isPart, null);
        } catch (Exception ex) {
            return new NodeHealthStatus(index, name, host, port, false, isPart, false, ex.getMessage());
        }
    }

    @Override
    public List<RedisLockEntry> listLocks(String pattern) {
        List<String> keys = new ArrayList<>();
        ScanOptions options = ScanOptions.scanOptions().match(pattern).count(100).build();
        redisTemplate.execute((RedisConnection connection) -> {
            try (Cursor<byte[]> cursor = connection.keyCommands().scan(options)) {
                while (cursor.hasNext()) {
                    keys.add(new String(cursor.next(), StandardCharsets.UTF_8));
                }
            }
            return null;
        });
        keys.sort(Comparator.naturalOrder());

        List<RedisLockEntry> entries = new ArrayList<>(keys.size());
        for (String key : keys) {
            String val = redisTemplate.opsForValue().get(key);
            if (val != null) {
                Long pttl = redisTemplate.getExpire(key, TimeUnit.MILLISECONDS);
                entries.add(new RedisLockEntry(key, val, pttl != null ? pttl : -1L));
            }
        }
        return entries;
    }
}
