package com.systemdesign.sharding.router;

import com.systemdesign.sharding.model.ShardingStrategy;

public record RoutingDecision(
        String shardId,
        int shardIndex,
        ShardingStrategy strategy,
        String shardKeyDescription,
        String reason
) {
}
