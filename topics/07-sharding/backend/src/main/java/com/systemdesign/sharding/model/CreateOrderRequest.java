package com.systemdesign.sharding.model;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateOrderRequest(
        @NotBlank @Size(max = 64) String orderId,
        @NotNull Long userId,
        @NotBlank @Size(max = 16) String region,
        @NotNull @DecimalMin("0.01") BigDecimal amount,
        @Size(max = 32) String status
) {
}
