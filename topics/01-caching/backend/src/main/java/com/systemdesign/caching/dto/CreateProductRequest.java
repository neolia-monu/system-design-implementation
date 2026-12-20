package com.systemdesign.caching.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateProductRequest(
        @NotBlank(message = "sku is required")
        @Size(max = 32, message = "sku must be at most 32 characters")
        String sku,

        @NotBlank(message = "name is required")
        @Size(max = 150, message = "name must be at most 150 characters")
        String name,

        @NotBlank(message = "category is required")
        @Size(max = 64, message = "category must be at most 64 characters")
        String category,

        @NotBlank(message = "description is required")
        String description,

        @NotNull(message = "price is required")
        @DecimalMin(value = "0.00", message = "price must be non-negative")
        BigDecimal price,

        @NotNull(message = "stock is required")
        @Min(value = 0, message = "stock must be non-negative")
        Integer stock
) {
}
