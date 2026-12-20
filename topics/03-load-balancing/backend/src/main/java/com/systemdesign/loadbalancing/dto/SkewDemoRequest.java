package com.systemdesign.loadbalancing.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SkewDemoRequest(
        String mode,
        @Min(6) @Max(60) int count,
        @Min(1) @Max(20) int concurrency
) {}
