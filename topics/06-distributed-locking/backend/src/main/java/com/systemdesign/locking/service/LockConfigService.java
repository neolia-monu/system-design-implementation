package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.LockMode;
import com.systemdesign.locking.dto.ApiDtos.LockConfigDto;
import com.systemdesign.locking.dto.ApiDtos.UpdateConfigRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.concurrent.atomic.AtomicReference;

@Service
public class LockConfigService {

    private final AtomicReference<LockConfigDto> config;

    public LockConfigService(
            @Value("${lab.lock.default-mode:REDLOCK_QUORUM}") LockMode defaultMode,
            @Value("${lab.lock.default-lease-ms:5000}") long defaultLeaseMs,
            @Value("${lab.lock.fencing-tokens-enabled:true}") boolean fencingTokensEnabled,
            @Value("${lab.lock.clock-drift-allowance-ms:250}") long clockDriftAllowanceMs) {
        this.config = new AtomicReference<>(
                new LockConfigDto(defaultMode, defaultLeaseMs, fencingTokensEnabled, clockDriftAllowanceMs)
        );
    }

    public LockConfigDto getConfig() {
        return config.get();
    }

    public LockConfigDto updateConfig(UpdateConfigRequest request) {
        LockConfigDto updated = new LockConfigDto(
                request.mode(),
                request.defaultLeaseMs(),
                request.fencingTokensEnabled(),
                request.clockDriftAllowanceMs()
        );
        config.set(updated);
        return updated;
    }
}
