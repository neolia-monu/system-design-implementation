package com.systemdesign.consistenthashing.model;

import java.time.Instant;

public record MigrationEvent(
        Instant timestamp,
        String action,
        String key,
        String fromNode,
        String toNode,
        long hashValue,
        String reason
) {
}
