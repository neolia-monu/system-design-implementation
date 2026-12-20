package com.systemdesign.loadbalancing.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateNodeRequest(
        @Min(1) @Max(10) Integer weight,
        Boolean simulatedDown,
        @Min(0) @Max(5000) Integer artificialDelayMs,
        @Min(0) @Max(100) Integer errorRatePercent,
        Boolean resetCircuitBreaker
) {}
