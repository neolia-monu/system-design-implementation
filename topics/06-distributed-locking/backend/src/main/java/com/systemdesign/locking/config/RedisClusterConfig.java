package com.systemdesign.locking.config;

import com.systemdesign.locking.service.LockNodeClient;
import com.systemdesign.locking.service.RedisLockNodeClient;
import io.lettuce.core.ClientOptions;
import io.lettuce.core.SocketOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.List;

@Configuration
public class RedisClusterConfig {

    @Value("${lab.redis.command-timeout-ms:1500}")
    private long commandTimeoutMs;

    private LettuceConnectionFactory buildFactory(String host, int port) {
        RedisStandaloneConfiguration serverConfig = new RedisStandaloneConfiguration(host, port);
        SocketOptions socketOptions = SocketOptions.builder()
                .connectTimeout(Duration.ofMillis(commandTimeoutMs))
                .build();
        ClientOptions clientOptions = ClientOptions.builder()
                .socketOptions(socketOptions)
                .disconnectedBehavior(ClientOptions.DisconnectedBehavior.REJECT_COMMANDS)
                .autoReconnect(true)
                .build();
        LettuceClientConfiguration clientConfig = LettuceClientConfiguration.builder()
                .commandTimeout(Duration.ofMillis(commandTimeoutMs))
                .clientOptions(clientOptions)
                .build();
        return new LettuceConnectionFactory(serverConfig, clientConfig);
    }

    @Bean(name = "redisConnectionFactory1")
    @Primary
    public LettuceConnectionFactory redisConnectionFactory1(
            @Value("${REDIS_1_HOST:localhost}") String host,
            @Value("${REDIS_1_PORT:6391}") int port) {
        return buildFactory(host, port);
    }

    @Bean(name = "redisConnectionFactory2")
    public LettuceConnectionFactory redisConnectionFactory2(
            @Value("${REDIS_2_HOST:localhost}") String host,
            @Value("${REDIS_2_PORT:6392}") int port) {
        return buildFactory(host, port);
    }

    @Bean(name = "redisConnectionFactory3")
    public LettuceConnectionFactory redisConnectionFactory3(
            @Value("${REDIS_3_HOST:localhost}") String host,
            @Value("${REDIS_3_PORT:6393}") int port) {
        return buildFactory(host, port);
    }

    @Bean(name = "redisTemplate1")
    @Primary
    public StringRedisTemplate redisTemplate1(
            @Qualifier("redisConnectionFactory1") LettuceConnectionFactory redisConnectionFactory1) {
        return new StringRedisTemplate(redisConnectionFactory1);
    }

    @Bean(name = "redisTemplate2")
    public StringRedisTemplate redisTemplate2(
            @Qualifier("redisConnectionFactory2") LettuceConnectionFactory redisConnectionFactory2) {
        return new StringRedisTemplate(redisConnectionFactory2);
    }

    @Bean(name = "redisTemplate3")
    public StringRedisTemplate redisTemplate3(
            @Qualifier("redisConnectionFactory3") LettuceConnectionFactory redisConnectionFactory3) {
        return new StringRedisTemplate(redisConnectionFactory3);
    }

    @Bean
    public List<LockNodeClient> lockNodeClients(
            @Qualifier("redisTemplate1") StringRedisTemplate redisTemplate1,
            @Qualifier("redisTemplate2") StringRedisTemplate redisTemplate2,
            @Qualifier("redisTemplate3") StringRedisTemplate redisTemplate3,
            @Value("${REDIS_1_HOST:localhost}") String host1,
            @Value("${REDIS_1_PORT:6391}") int port1,
            @Value("${REDIS_2_HOST:localhost}") String host2,
            @Value("${REDIS_2_PORT:6392}") int port2,
            @Value("${REDIS_3_HOST:localhost}") String host3,
            @Value("${REDIS_3_PORT:6393}") int port3) {
        return List.of(
                new RedisLockNodeClient(1, "redis-1", host1, port1, redisTemplate1),
                new RedisLockNodeClient(2, "redis-2", host2, port2, redisTemplate2),
                new RedisLockNodeClient(3, "redis-3", host3, port3, redisTemplate3)
        );
    }
}
