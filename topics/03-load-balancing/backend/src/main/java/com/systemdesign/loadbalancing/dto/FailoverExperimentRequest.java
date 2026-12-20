package com.systemdesign.loadbalancing.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record FailoverExperimentRequest(
        @NotBlank String downNodeId,
        @Min(4) @Max(60) int requestCount,
        Boolean restoreAfter,
        Boolean triggerViaErrorRate
) {}
