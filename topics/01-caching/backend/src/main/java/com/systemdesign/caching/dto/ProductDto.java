package com.systemdesign.caching.dto;

import com.systemdesign.caching.model.Product;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductDto(
        Long id,
        String sku,
        String name,
        String category,
        String description,
        BigDecimal price,
        Integer stock,
        Instant updatedAt
) {
    public static ProductDto fromEntity(Product product) {
        return new ProductDto(
                product.getId(),
                product.getSku(),
                product.getName(),
                product.getCategory(),
                product.getDescription(),
                product.getPrice(),
                product.getStock(),
                product.getUpdatedAt()
        );
    }
}
