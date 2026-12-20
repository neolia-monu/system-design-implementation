package com.systemdesign.caching.dto;

public record ApiTraceResponse<T>(
        T data,
        RequestTrace trace
) {
}
