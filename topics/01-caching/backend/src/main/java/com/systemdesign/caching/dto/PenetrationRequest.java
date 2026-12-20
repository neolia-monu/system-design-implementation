package com.systemdesign.caching.dto;

public record PenetrationRequest(
        Long missingId,
        Integer requests
) {
}
