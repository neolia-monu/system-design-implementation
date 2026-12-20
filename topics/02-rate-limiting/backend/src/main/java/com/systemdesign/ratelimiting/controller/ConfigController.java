package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.model.RateLimitConfig;
import com.systemdesign.ratelimiting.service.RateLimitConfigService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/config")
public class ConfigController {

    private final RateLimitConfigService configService;

    public ConfigController(RateLimitConfigService configService) {
        this.configService = configService;
    }

    @GetMapping
    public ResponseEntity<RateLimitConfig> getConfig() {
        return ResponseEntity.ok(configService.getConfig());
    }

    @PutMapping
    public ResponseEntity<RateLimitConfig> updateConfig(@Valid @RequestBody RateLimitConfig config) {
        return ResponseEntity.ok(configService.updateConfig(config));
    }
}
