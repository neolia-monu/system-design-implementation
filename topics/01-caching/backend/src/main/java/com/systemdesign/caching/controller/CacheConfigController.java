package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.CacheConfigDto;
import com.systemdesign.caching.dto.CacheConfigUpdateRequest;
import com.systemdesign.caching.service.CacheConfigService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/cache/config")
public class CacheConfigController {

    private final CacheConfigService configService;

    public CacheConfigController(CacheConfigService configService) {
        this.configService = configService;
    }

    @GetMapping
    public CacheConfigDto fetch() {
        return configService.getConfig();
    }

    @PutMapping
    public CacheConfigDto modify(@RequestBody CacheConfigUpdateRequest payload) {
        return configService.updateConfig(payload);
    }
}
