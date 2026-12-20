package com.systemdesign.sharding.model;

import java.time.Instant;

public record QueryLogEntry(
        long id,
        Instant timestamp,
        String operation,
        String targetNode,
        String sql,
        String detail,
        double durationMs,
        String outcome
) {
}
