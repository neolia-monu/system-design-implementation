package com.systemdesign.loadbalancing.dto;

public record TraceStep(
        String stage,
        String status,
        String detail,
        long durationMs
) {}
