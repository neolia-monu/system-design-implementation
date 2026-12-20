package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.service.RateLimitConfigService;
import com.systemdesign.ratelimiting.service.RedisInspectorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final RedisInspectorService redisInspector;
    private final RateLimitConfigService configService;

    public HealthController(RedisInspectorService redisInspector, RateLimitConfigService configService) {
        this.redisInspector = redisInspector;
        this.configService = configService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        boolean redisUp = redisInspector.ping();
        var cfg = configService.getConfig();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", redisUp ? "UP" : "DEGRADED");
        body.put("service", "rate-limiting-lab-backend");
        body.put("redis", redisUp ? "UP" : "DOWN");
        body.put("limiterEnabled", cfg.enabled());
        body.put("algorithm", cfg.algorithm().name());
        body.put("failOpen", cfg.failOpen());
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(body);
    }
}
