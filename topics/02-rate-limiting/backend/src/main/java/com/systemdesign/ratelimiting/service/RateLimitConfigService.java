package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.RateLimitConfig;
import org.springframework.stereotype.Service;

import java.util.concurrent.atomic.AtomicReference;

@Service
public class RateLimitConfigService {

    private final AtomicReference<RateLimitConfig> current = new AtomicReference<>(RateLimitConfig.defaults());

    public RateLimitConfig getConfig() {
        return current.get();
    }

    public RateLimitConfig updateConfig(RateLimitConfig next) {
        current.set(next);
        return next;
    }
}
