package com.systemdesign.sharding.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record LabConfig(
        @NotNull ShardingStrategy strategy,
        @Min(0) @Max(5000) int replicationLagMs,
        boolean readFromReplica,
        boolean readYourWritesEnabled
) {
}
