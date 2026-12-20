package com.systemdesign.sharding.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Configuration
public class ShardDataSourceConfig {

    public static final List<String> PRIMARY_SHARDS = List.of("shard-0", "shard-1", "shard-2");
    public static final String REPLICA_ID = "replica-0";

    private final Map<String, HikariDataSource> managedPools = new LinkedHashMap<>();

    @Bean("shard0DataSource")
    public DataSource shard0DataSource(
            @Value("${sharding.shards.shard-0.url}") String url,
            @Value("${sharding.shards.shard-0.username}") String user,
            @Value("${sharding.shards.shard-0.password}") String pass,
            @Value("${sharding.pool.maximum-pool-size:4}") int maxPool,
            @Value("${sharding.pool.connection-timeout-ms:3000}") long connTimeout,
            @Value("${sharding.pool.validation-timeout-ms:2000}") long valTimeout
    ) {
        return createPool("shard-0", url, user, pass, maxPool, connTimeout, valTimeout);
    }

    @Bean("shard1DataSource")
    public DataSource shard1DataSource(
            @Value("${sharding.shards.shard-1.url}") String url,
            @Value("${sharding.shards.shard-1.username}") String user,
            @Value("${sharding.shards.shard-1.password}") String pass,
            @Value("${sharding.pool.maximum-pool-size:4}") int maxPool,
            @Value("${sharding.pool.connection-timeout-ms:3000}") long connTimeout,
            @Value("${sharding.pool.validation-timeout-ms:2000}") long valTimeout
    ) {
        return createPool("shard-1", url, user, pass, maxPool, connTimeout, valTimeout);
    }

    @Bean("shard2DataSource")
    public DataSource shard2DataSource(
            @Value("${sharding.shards.shard-2.url}") String url,
            @Value("${sharding.shards.shard-2.username}") String user,
            @Value("${sharding.shards.shard-2.password}") String pass,
            @Value("${sharding.pool.maximum-pool-size:4}") int maxPool,
            @Value("${sharding.pool.connection-timeout-ms:3000}") long connTimeout,
            @Value("${sharding.pool.validation-timeout-ms:2000}") long valTimeout
    ) {
        return createPool("shard-2", url, user, pass, maxPool, connTimeout, valTimeout);
    }

    @Bean("replica0DataSource")
    public DataSource replica0DataSource(
            @Value("${sharding.shards.replica-0.url}") String url,
            @Value("${sharding.shards.replica-0.username}") String user,
            @Value("${sharding.shards.replica-0.password}") String pass,
            @Value("${sharding.pool.maximum-pool-size:4}") int maxPool,
            @Value("${sharding.pool.connection-timeout-ms:3000}") long connTimeout,
            @Value("${sharding.pool.validation-timeout-ms:2000}") long valTimeout
    ) {
        return createPool(REPLICA_ID, url, user, pass, maxPool, connTimeout, valTimeout);
    }

    @Bean("shardJdbcTemplates")
    public Map<String, JdbcTemplate> shardJdbcTemplates(
            @Qualifier("shard0DataSource") DataSource shard0DataSource,
            @Qualifier("shard1DataSource") DataSource shard1DataSource,
            @Qualifier("shard2DataSource") DataSource shard2DataSource
    ) {
        Map<String, JdbcTemplate> map = new LinkedHashMap<>();
        map.put("shard-0", buildTemplate(shard0DataSource));
        map.put("shard-1", buildTemplate(shard1DataSource));
        map.put("shard-2", buildTemplate(shard2DataSource));
        return map;
    }

    @Bean("replicaJdbcTemplate")
    public JdbcTemplate replicaJdbcTemplate(@Qualifier("replica0DataSource") DataSource replica0DataSource) {
        return buildTemplate(replica0DataSource);
    }

    private JdbcTemplate buildTemplate(DataSource dataSource) {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.setQueryTimeout(5);
        return jdbc;
    }

    private HikariDataSource createPool(
            String poolName,
            String url,
            String user,
            String pass,
            int maxPool,
            long connTimeout,
            long valTimeout
    ) {
        HikariConfig config = new HikariConfig();
        config.setPoolName("hikari-" + poolName);
        config.setJdbcUrl(url);
        config.setUsername(user);
        config.setPassword(pass);
        config.setDriverClassName("org.postgresql.Driver");
        config.setMaximumPoolSize(maxPool);
        config.setMinimumIdle(1);
        config.setConnectionTimeout(connTimeout);
        config.setValidationTimeout(valTimeout);
        config.setInitializationFailTimeout(-1);
        config.setKeepaliveTime(60_000);
        HikariDataSource ds = new HikariDataSource(config);
        managedPools.put(poolName, ds);
        return ds;
    }

    @PreDestroy
    public void closePools() {
        managedPools.values().forEach(HikariDataSource::close);
    }
}
