package com.systemdesign.loadbalancing.dto;

import java.time.Instant;

public record LogEventDto(
        String id,
        String type,
        String level,
        String nodeId,
        String message,
        Long latencyMs,
        Integer statusCode,
        Instant timestamp
) {}
