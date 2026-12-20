package com.systemdesign.consistenthashing.model;

import java.util.List;

public record RingLookupTrace(
        String key,
        String effectiveKey,
        Integer saltBucket,
        boolean salted,
        long hashValue,
        double angleDegrees,
        HashMode hashMode,
        String targetNode,
        String virtualNodeLabel,
        Long virtualNodeHash,
        Double virtualNodeAngle,
        double clockwiseWalk,
        boolean wrappedAround,
        boolean found,
        String value,
        double latencyMs,
        List<String> steps
) {
}
