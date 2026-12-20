package com.systemdesign.ratelimiting.model;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record RateLimitConfig(
        boolean enabled,
        @NotNull Algorithm algorithm,
        @Min(1) @Max(500) int capacity,
        @Min(1) @Max(3600) int windowSeconds,
        @DecimalMin("0.1") @DecimalMax("500.0") double refillRatePerSecond,
        @NotNull KeyStrategy keyStrategy,
        boolean failOpen
) {
    public static RateLimitConfig defaults() {
        return new RateLimitConfig(
                true,
                Algorithm.TOKEN_BUCKET,
                10,
                10,
                2.0,
                KeyStrategy.CLIENT_ID,
                true
        );
    }
}
