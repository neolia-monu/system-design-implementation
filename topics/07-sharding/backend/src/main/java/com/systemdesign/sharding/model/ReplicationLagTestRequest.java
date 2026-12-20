package com.systemdesign.sharding.model;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ReplicationLagTestRequest(
        @NotNull Long userId,
        @NotBlank String region,
        @NotNull @DecimalMin("0.01") BigDecimal amount,
        @Min(50) @Max(5000) int lagMs
) {
}
