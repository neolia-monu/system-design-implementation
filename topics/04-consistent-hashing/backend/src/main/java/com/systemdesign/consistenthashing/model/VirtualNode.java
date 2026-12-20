package com.systemdesign.consistenthashing.model;

public record VirtualNode(
        String nodeId,
        int replicaIndex,
        String label,
        long hashValue,
        double angleDegrees
) {
}
