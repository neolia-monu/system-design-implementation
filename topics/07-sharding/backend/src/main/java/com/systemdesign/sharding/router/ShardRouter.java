package com.systemdesign.sharding.router;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.ShardingStrategy;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Objects;

@Component
public class ShardRouter {

    public RoutingDecision route(ShardingStrategy strategy, long userId, String region) {
        String normalizedRegion = region == null ? "US" : region.trim().toUpperCase(Locale.ROOT);
        return switch (strategy) {
            case HASH_MODULO -> routeHash(userId);
            case RANGE_BASED -> routeRange(userId);
            case GEO_DIRECTORY -> routeGeo(normalizedRegion);
        };
    }

    private RoutingDecision routeHash(long userId) {
        int rawHash = Objects.hashCode(userId);
        int idx = rawHash == Integer.MIN_VALUE ? 0 : Math.abs(rawHash) % ShardDataSourceConfig.PRIMARY_SHARDS.size();
        String shardId = ShardDataSourceConfig.PRIMARY_SHARDS.get(idx);
        return new RoutingDecision(
                shardId,
                idx,
                ShardingStrategy.HASH_MODULO,
                "userId=" + userId,
                "abs(hash(" + userId + ")) % 3 = " + idx + " -> " + shardId
        );
    }

    private RoutingDecision routeRange(long userId) {
        int idx;
        String rangeLabel;
        if (userId < 1000L) {
            idx = 0;
            rangeLabel = "< 1000";
        } else if (userId < 2000L) {
            idx = 1;
            rangeLabel = "1000..1999";
        } else {
            idx = 2;
            rangeLabel = ">= 2000";
        }
        String shardId = ShardDataSourceConfig.PRIMARY_SHARDS.get(idx);
        return new RoutingDecision(
                shardId,
                idx,
                ShardingStrategy.RANGE_BASED,
                "userId=" + userId,
                "userId " + userId + " in range [" + rangeLabel + "] -> " + shardId
        );
    }

    private RoutingDecision routeGeo(String region) {
        int idx;
        String directoryRule;
        switch (region) {
            case "US", "AMER", "NA", "LATAM" -> {
                idx = 0;
                directoryRule = region + " in {US, AMER}";
            }
            case "EU", "EMEA" -> {
                idx = 1;
                directoryRule = region + " in {EU, EMEA}";
            }
            case "APAC", "ASIA" -> {
                idx = 2;
                directoryRule = region + " in {APAC, ASIA}";
            }
            default -> {
                idx = 0;
                directoryRule = "unknown region '" + region + "' -> default US/AMER shard";
            }
        }
        String shardId = ShardDataSourceConfig.PRIMARY_SHARDS.get(idx);
        return new RoutingDecision(
                shardId,
                idx,
                ShardingStrategy.GEO_DIRECTORY,
                "region=" + region,
                directoryRule + " -> " + shardId
        );
    }

    public static String normalizeRegion(String region) {
        if (region == null || region.isBlank()) {
            return "US";
        }
        return region.trim().toUpperCase(Locale.ROOT);
    }
}
