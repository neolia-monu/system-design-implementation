package com.systemdesign.sharding.model;

import java.time.Instant;
import java.util.Map;

public record HealthResponse(
        String status,
        Map<String, String> shards,
        String replica,
        Instant timestamp
) {
}
