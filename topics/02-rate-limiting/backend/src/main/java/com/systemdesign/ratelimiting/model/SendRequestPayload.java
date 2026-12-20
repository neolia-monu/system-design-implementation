package com.systemdesign.ratelimiting.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SendRequestPayload(
        String clientId,
        String apiKey,
        String ipAddress,
        @Min(1) @Max(100) Integer cost
) {
    public int resolvedCost() {
        return cost == null || cost < 1 ? 1 : cost;
    }
}
