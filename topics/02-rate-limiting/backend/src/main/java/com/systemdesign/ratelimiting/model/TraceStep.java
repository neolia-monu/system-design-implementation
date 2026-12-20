package com.systemdesign.ratelimiting.model;

public record TraceStep(
        String stage,
        String detail,
        String status,
        double durationMs
) {}
