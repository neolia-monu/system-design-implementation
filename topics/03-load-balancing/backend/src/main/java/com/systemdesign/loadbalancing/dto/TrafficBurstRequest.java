package com.systemdesign.loadbalancing.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record TrafficBurstRequest(
        @Min(1) @Max(200) int count,
        @Min(1) @Max(25) int concurrency,
        String clientIpMode,
        String fixedClientIp
) {}
