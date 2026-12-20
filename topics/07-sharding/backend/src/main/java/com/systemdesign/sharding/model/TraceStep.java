package com.systemdesign.sharding.model;

public record TraceStep(
        String stage,
        String target,
        String detail,
        double durationMs,
        String status
) {
}
