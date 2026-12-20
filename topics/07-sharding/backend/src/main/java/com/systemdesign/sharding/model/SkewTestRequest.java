package com.systemdesign.sharding.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record SkewTestRequest(
        @Min(3) @Max(300) int count,
        @NotBlank String pattern
) {
}
