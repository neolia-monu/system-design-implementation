package com.systemdesign.consistenthashing.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record LabConfig(
        @Min(1) @Max(200) int virtualNodesPerNode,
        @NotNull HashMode hashMode,
        boolean hotKeySaltingEnabled,
        @Min(2) @Max(8) int saltBuckets
) {
    public static LabConfig defaults() {
        return new LabConfig(50, HashMode.CONSISTENT_HASH, false, 4);
    }
}
