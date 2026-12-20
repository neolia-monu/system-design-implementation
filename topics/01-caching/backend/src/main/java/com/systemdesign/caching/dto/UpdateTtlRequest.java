package com.systemdesign.caching.dto;

import jakarta.validation.constraints.Min;

public record UpdateTtlRequest(
        @Min(value = 1, message = "ttlSeconds must be at least 1")
        long ttlSeconds
) {
}
