package com.systemdesign.sharding;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.ShardingStrategy;
import com.systemdesign.sharding.router.RoutingDecision;
import com.systemdesign.sharding.router.ShardRouter;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ShardRouterTest {

    private final ShardRouter router = new ShardRouter();

    @Test
    void hashModuloIsDeterministicAndBalancesSequentialUsers() {
        RoutingDecision first = router.route(ShardingStrategy.HASH_MODULO, 42L, "US");
        RoutingDecision second = router.route(ShardingStrategy.HASH_MODULO, 42L, "APAC");
        assertThat(second.shardId()).isEqualTo(first.shardId());
        assertThat(first.strategy()).isEqualTo(ShardingStrategy.HASH_MODULO);
        assertThat(first.shardKeyDescription()).isEqualTo("userId=42");

        Map<String, Integer> counts = new HashMap<>();
        for (long userId = 0; userId < 300; userId++) {
            String shard = router.route(ShardingStrategy.HASH_MODULO, userId, "US").shardId();
            counts.merge(shard, 1, Integer::sum);
        }
        assertThat(counts.keySet()).containsExactlyInAnyOrderElementsOf(ShardDataSourceConfig.PRIMARY_SHARDS);
        counts.values().forEach(count -> assertThat(count).isEqualTo(100));
    }

    @Test
    void hashModuloHandlesExtremeNegativeUserId() {
        RoutingDecision decision = router.route(ShardingStrategy.HASH_MODULO, Long.MIN_VALUE, "US");
        assertThat(ShardDataSourceConfig.PRIMARY_SHARDS).contains(decision.shardId());
        assertThat(decision.shardIndex()).isBetween(0, 2);
    }

    @ParameterizedTest
    @CsvSource({
            "0, shard-0, 0",
            "999, shard-0, 0",
            "1000, shard-1, 1",
            "1999, shard-1, 1",
            "2000, shard-2, 2",
            "9500, shard-2, 2"
    })
    void rangeBasedRoutesByContiguousUserIdBoundaries(long userId, String expectedShard, int expectedIndex) {
        RoutingDecision decision = router.route(ShardingStrategy.RANGE_BASED, userId, "EU");
        assertThat(decision.shardId()).isEqualTo(expectedShard);
        assertThat(decision.shardIndex()).isEqualTo(expectedIndex);
        assertThat(decision.strategy()).isEqualTo(ShardingStrategy.RANGE_BASED);
    }

    @ParameterizedTest
    @CsvSource({
            "US, shard-0",
            "amer, shard-0",
            " NA , shard-0",
            "LATAM, shard-0",
            "EU, shard-1",
            "emea, shard-1",
            "APAC, shard-2",
            "asia, shard-2",
            "UNKNOWN, shard-0"
    })
    void geoDirectoryRoutesNormalizedRegionsAndDefaultsUnknownToShard0(String region, String expectedShard) {
        RoutingDecision decision = router.route(ShardingStrategy.GEO_DIRECTORY, 123L, region);
        assertThat(decision.shardId()).isEqualTo(expectedShard);
        assertThat(decision.strategy()).isEqualTo(ShardingStrategy.GEO_DIRECTORY);
    }

    @Test
    void normalizeRegionDefaultsBlankAndNullToUs() {
        assertThat(ShardRouter.normalizeRegion(null)).isEqualTo("US");
        assertThat(ShardRouter.normalizeRegion("   ")).isEqualTo("US");
        assertThat(ShardRouter.normalizeRegion(" eu ")).isEqualTo("EU");
    }
}
