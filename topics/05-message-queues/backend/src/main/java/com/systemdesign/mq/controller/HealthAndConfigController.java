package com.systemdesign.mq.controller;

import com.systemdesign.mq.model.ApiDtos.ConfigUpdateRequest;
import com.systemdesign.mq.model.ApiDtos.HealthResponse;
import com.systemdesign.mq.model.LabConfig;
import com.systemdesign.mq.service.HealthService;
import com.systemdesign.mq.service.LabConfigService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class HealthAndConfigController {

    private final HealthService healthService;
    private final LabConfigService configService;

    public HealthAndConfigController(HealthService healthService, LabConfigService configService) {
        this.healthService = healthService;
        this.configService = configService;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return healthService.checkHealth();
    }

    @GetMapping("/config")
    public LabConfig getConfig() {
        return configService.getConfig();
    }

    @PutMapping("/config")
    public LabConfig updateConfig(@Valid @RequestBody ConfigUpdateRequest request) {
        return configService.updateConfig(request);
    }
}
