package com.systemdesign.loadbalancing.dto;

public record ProxyRequest(
        String clientIp,
        String path
) {}
