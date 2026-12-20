package com.systemdesign.sharding.model;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderRecord(
        String orderId,
        long userId,
        String region,
        BigDecimal amount,
        String status,
        String shardSource,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
}
