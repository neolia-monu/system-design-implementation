package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.LabConfigDto;
import com.systemdesign.loadbalancing.dto.UpdateConfigRequest;
import com.systemdesign.loadbalancing.service.LabConfigService;
import com.systemdesign.loadbalancing.service.MetricsService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/config")
public class ConfigController {

    private final LabConfigService configService;
    private final MetricsService metricsService;

    public ConfigController(LabConfigService configService, MetricsService metricsService) {
        this.configService = configService;
        this.metricsService = metricsService;
    }

    @GetMapping
    public LabConfigDto getConfig() {
        return configService.getConfig();
    }

    @PutMapping
    public LabConfigDto updateConfig(@Valid @RequestBody UpdateConfigRequest request) {
        LabConfigDto updated = configService.update(request);
        metricsService.addLog(
                "CONFIG",
                "INFO",
                null,
                "Config updated: algo=" + updated.algorithm()
                        + ", healthChecks=" + updated.activeHealthChecks()
                        + ", cb=" + updated.circuitBreakerEnabled()
                        + ", sticky=" + updated.stickySessionsEnabled(),
                0L,
                null
        );
        return updated;
    }
}
