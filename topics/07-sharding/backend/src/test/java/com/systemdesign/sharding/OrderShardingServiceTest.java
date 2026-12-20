package com.systemdesign.sharding;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.LabConfig;
import com.systemdesign.sharding.model.LookupResponse;
import com.systemdesign.sharding.model.OrderRecord;
import com.systemdesign.sharding.model.ScatterGatherResponse;
import com.systemdesign.sharding.model.ShardingStrategy;
import com.systemdesign.sharding.router.ShardRouter;
import com.systemdesign.sharding.service.LabStateService;
import com.systemdesign.sharding.service.OrderShardingService;
import com.systemdesign.sharding.service.ReplicationService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class OrderShardingServiceTest {

    private Map<String, JdbcTemplate> shardJdbcs;
    private JdbcTemplate replicaJdbc;
    private ShardRouter router;
    private LabStateService state;
    private ReplicationService replication;
    private OrderShardingService service;

    @BeforeEach
    void setUp() {
        shardJdbcs = new LinkedHashMap<>();
        for (String shard : ShardDataSourceConfig.PRIMARY_SHARDS) {
            shardJdbcs.put(shard, mock(JdbcTemplate.class));
        }
        replicaJdbc = mock(JdbcTemplate.class);
        router = new ShardRouter();
        state = new LabStateService();
        replication = mock(ReplicationService.class);
        service = new OrderShardingService(shardJdbcs, replicaJdbc, router, state, replication);
    }

    @AfterEach
    void tearDown() {
        service.shutdown();
    }

    @Test
    @SuppressWarnings("unchecked")
    void scatterGatherFansOutMergesSortedDescAndAppliesLimit() {
        Instant t1 = Instant.parse("2026-12-01T10:00:00Z");
        Instant t2 = Instant.parse("2026-12-01T10:01:00Z");
        Instant t3 = Instant.parse("2026-12-01T10:02:00Z");

        OrderRecord o1 = order("ORD-1", 10L, "US", "shard-0", 1L, t1);
        OrderRecord o2 = order("ORD-2", 11L, "EU", "shard-1", 1L, t3);
        OrderRecord o3 = order("ORD-3", 12L, "APAC", "shard-2", 1L, t2);

        when(shardJdbcs.get("shard-0").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class))).thenReturn(10);
        when(shardJdbcs.get("shard-1").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class))).thenReturn(20);
        when(shardJdbcs.get("shard-2").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class))).thenReturn(30);

        when(shardJdbcs.get("shard-0").query(contains("ORDER BY updated_at DESC"), any(RowMapper.class), anyInt()))
                .thenReturn(List.of(o1));
        when(shardJdbcs.get("shard-1").query(contains("ORDER BY updated_at DESC"), any(RowMapper.class), anyInt()))
                .thenReturn(List.of(o2));
        when(shardJdbcs.get("shard-2").query(contains("ORDER BY updated_at DESC"), any(RowMapper.class), anyInt()))
                .thenReturn(List.of(o3));

        ScatterGatherResponse response = service.scatterGather("ALL", 2);

        assertThat(response.regionFilter()).isEqualTo("ALL");
        assertThat(response.shardsQueried()).isEqualTo(3);
        assertThat(response.totalRowsScanned()).isEqualTo(60);
        assertThat(response.rowsReturned()).isEqualTo(2);
        assertThat(response.orders()).extracting(OrderRecord::orderId).containsExactly("ORD-2", "ORD-3");
        assertThat(response.perShard()).containsKeys("shard-0", "shard-1", "shard-2");
        assertThat(state.getMetrics().totalScatterGatherReads()).isEqualTo(1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void scatterGatherSurvivesSingleShardFailureWithRegionFilter() {
        OrderRecord usOrder = order("ORD-US", 1L, "US", "shard-0", 1L, Instant.parse("2026-12-01T12:00:00Z"));

        when(shardJdbcs.get("shard-0").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class))).thenReturn(4);
        when(shardJdbcs.get("shard-0").query(contains("WHERE region = ?"), any(RowMapper.class), eq("US"), eq(10)))
                .thenReturn(List.of(usOrder));
        when(shardJdbcs.get("shard-1").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class)))
                .thenThrow(new RuntimeException("connection refused"));
        when(shardJdbcs.get("shard-2").queryForObject(eq("SELECT COUNT(*) FROM orders"), eq(Integer.class))).thenReturn(2);
        when(shardJdbcs.get("shard-2").query(contains("WHERE region = ?"), any(RowMapper.class), eq("US"), eq(10)))
                .thenReturn(List.of());

        ScatterGatherResponse response = service.scatterGather("us", 10);

        assertThat(response.regionFilter()).isEqualTo("US");
        assertThat(response.totalRowsScanned()).isEqualTo(6);
        assertThat(response.rowsReturned()).isEqualTo(1);
        assertThat(response.perShard().get("shard-1").status()).isEqualTo("ERROR");
        assertThat(response.perShard().get("shard-0").status()).isEqualTo("OK");
        assertThat(response.orders()).extracting(OrderRecord::orderId).containsExactly("ORD-US");
    }

    @Test
    @SuppressWarnings("unchecked")
    void readYourWritesPinsRecentWriterToPrimaryInsteadOfReplica() {
        state.updateConfig(new LabConfig(ShardingStrategy.HASH_MODULO, 1500, true, true));
        long userId = 42L;
        String primaryShard = router.route(ShardingStrategy.HASH_MODULO, userId, "US").shardId();
        OrderRecord primaryOrder = order("ORD-RYOW", userId, "US", primaryShard, 2L, Instant.now());

        state.recordUserWrite(userId, primaryShard, 1500L);
        when(shardJdbcs.get(primaryShard).query(contains("WHERE order_id = ?"), any(RowMapper.class), eq("ORD-RYOW")))
                .thenReturn(List.of(primaryOrder));

        LookupResponse response = service.lookupOrder("ORD-RYOW", userId, "US");

        assertThat(response.readYourWritesSticky()).isTrue();
        assertThat(response.servedBy()).isEqualTo(primaryShard);
        assertThat(response.staleReadDetected()).isFalse();
        assertThat(response.order()).isEqualTo(primaryOrder);
        verify(replicaJdbc, never()).query(any(String.class), any(RowMapper.class), any());
        assertThat(state.getMetrics().ryowStickyRedirects()).isEqualTo(1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void disabledRyowReadsReplicaAndDetectsStaleMissAgainstPrimary() {
        state.updateConfig(new LabConfig(ShardingStrategy.HASH_MODULO, 1500, true, false));
        long userId = 42L;
        String primaryShard = router.route(ShardingStrategy.HASH_MODULO, userId, "US").shardId();
        OrderRecord primaryOrder = order("ORD-STALE", userId, "US", primaryShard, 1L, Instant.now());

        state.recordUserWrite(userId, primaryShard, 1500L);
        when(replicaJdbc.query(contains("WHERE order_id = ?"), any(RowMapper.class), eq("ORD-STALE")))
                .thenReturn(List.of());
        when(shardJdbcs.get(primaryShard).query(contains("WHERE order_id = ?"), any(RowMapper.class), eq("ORD-STALE")))
                .thenReturn(List.of(primaryOrder));

        LookupResponse response = service.lookupOrder("ORD-STALE", userId, "US");

        assertThat(response.readYourWritesSticky()).isFalse();
        assertThat(response.servedBy()).isEqualTo(ShardDataSourceConfig.REPLICA_ID);
        assertThat(response.staleReadDetected()).isTrue();
        assertThat(response.order()).isNull();
        assertThat(state.getMetrics().staleReadsDetected()).isEqualTo(1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void expiredWriteFenceFallsBackToReplicaEvenWithRyowEnabled() {
        state.updateConfig(new LabConfig(ShardingStrategy.HASH_MODULO, 1500, true, true));
        long userId = 99L;
        String primaryShard = router.route(ShardingStrategy.HASH_MODULO, userId, "EU").shardId();
        OrderRecord replicatedOrder = order("ORD-OLD", userId, "EU", primaryShard, 1L, Instant.now());

        // 0ms fence expires immediately
        state.recordUserWrite(userId, primaryShard, 0L);
        when(replicaJdbc.query(contains("WHERE order_id = ?"), any(RowMapper.class), eq("ORD-OLD")))
                .thenReturn(List.of(replicatedOrder));
        when(shardJdbcs.get(primaryShard).query(contains("WHERE order_id = ?"), any(RowMapper.class), eq("ORD-OLD")))
                .thenReturn(List.of(replicatedOrder));

        LookupResponse response = service.lookupOrder("ORD-OLD", userId, "EU");

        assertThat(response.readYourWritesSticky()).isFalse();
        assertThat(response.servedBy()).isEqualTo(ShardDataSourceConfig.REPLICA_ID);
        assertThat(response.staleReadDetected()).isFalse();
        assertThat(response.order()).isEqualTo(replicatedOrder);
    }

    @Test
    void distributionStatsComputesUniformAndSkewedRatios() {
        assertThat(OrderShardingService.computeDistributionStats(List.of()))
                .isEqualTo(new OrderShardingService.DistributionStats(1.0, 0.0));
        assertThat(OrderShardingService.computeDistributionStats(List.of(0L, 0L, 0L)))
                .isEqualTo(new OrderShardingService.DistributionStats(1.0, 0.0));
        assertThat(OrderShardingService.computeDistributionStats(List.of(10L, 10L, 10L)))
                .isEqualTo(new OrderShardingService.DistributionStats(1.0, 0.0));

        OrderShardingService.DistributionStats skewed = OrderShardingService.computeDistributionStats(List.of(2L, 4L, 12L));
        assertThat(skewed.skewRatio()).isEqualTo(6.0);
        assertThat(skewed.stdDev()).isGreaterThan(4.0);
    }

    private static OrderRecord order(String id, long userId, String region, String shard, long version, Instant updatedAt) {
        return new OrderRecord(id, userId, region, new BigDecimal("49.99"), "PAID", shard, version, updatedAt, updatedAt);
    }
}
