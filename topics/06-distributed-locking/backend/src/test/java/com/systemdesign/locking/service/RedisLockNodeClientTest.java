package com.systemdesign.locking.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RedisLockNodeClientTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    private RedisLockNodeClient client;

    @BeforeEach
    void setUp() {
        client = new RedisLockNodeClient(1, "redis-1", "localhost", 6391, redisTemplate);
    }

    @Test
    @SuppressWarnings("unchecked")
    void releaseUsesCompareAndDeleteLuaWithOwnerToken() {
        ArgumentCaptor<RedisScript<Long>> scriptCaptor = ArgumentCaptor.forClass(RedisScript.class);
        when(redisTemplate.execute(scriptCaptor.capture(), eq(List.of("lock:inv:1")), eq("worker-A:tok1")))
                .thenReturn(1L);
        when(redisTemplate.execute(scriptCaptor.capture(), eq(List.of("lock:inv:1")), eq("worker-B:wrong")))
                .thenReturn(0L);

        assertThat(client.release("lock:inv:1", "worker-A:tok1")).isTrue();
        assertThat(client.release("lock:inv:1", "worker-B:wrong")).isFalse();

        String lua = scriptCaptor.getAllValues().getFirst().getScriptAsString();
        assertThat(lua).contains("redis.call('GET', KEYS[1]) == ARGV[1]");
        assertThat(lua).contains("redis.call('DEL', KEYS[1])");
    }

    @Test
    void partitionedNodeRejectsLockOperations() {
        client.setPartitioned(true);
        assertThatThrownBy(() -> client.acquire("lock:inv:1", "worker-A:1", 2000))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> client.renew("lock:inv:1", "worker-A:1", 2000))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> client.release("lock:inv:1", "worker-A:1"))
                .isInstanceOf(IllegalStateException.class);
    }
}
