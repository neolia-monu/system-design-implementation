package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.LockMode;
import com.systemdesign.locking.domain.ProtectedResource;
import com.systemdesign.locking.domain.WriteHistoryEntry;
import com.systemdesign.locking.dto.ApiDtos.LockConfigDto;
import com.systemdesign.locking.dto.ApiDtos.WriteResourceResponse;
import com.systemdesign.locking.repository.ProtectedResourceRepository;
import com.systemdesign.locking.repository.WriteHistoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProtectedResourceServiceTest {

    @Mock
    private ProtectedResourceRepository resourceRepository;
    @Mock
    private WriteHistoryRepository historyRepository;
    @Mock
    private LockConfigService configService;

    private LockMetricsService metricsService;
    private ProtectedResourceService service;

    @BeforeEach
    void setUp() {
        metricsService = new LockMetricsService();
        service = new ProtectedResourceService(resourceRepository, historyRepository, configService, metricsService);
    }

    @Test
    void rejectsStaleFencingTokenWhenGuardEnabled() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, true, 250));
        ProtectedResource current = new ProtectedResource("item:42", "val-B", "worker-B", 10L, Instant.now());
        when(resourceRepository.findByResourceKey("item:42")).thenReturn(Optional.of(current));
        when(resourceRepository.updateWithFencingGuard("item:42", "worker-A", 9L, "stale-val")).thenReturn(0);

        WriteResourceResponse resp = service.write("item:42", "worker-A", 9L, "stale-val");

        assertThat(resp.accepted()).isFalse();
        assertThat(resp.staleToken()).isTrue();
        assertThat(resp.currentToken()).isEqualTo(10L);
        assertThat(resp.currentValue()).isEqualTo("val-B");
        assertThat(metricsService.snapshot(10L, 0, 3, 3).staleWritesBlocked()).isEqualTo(1);
        verify(resourceRepository, never()).updateUnguarded(any(), any(), any(Long.class), any());
        verify(historyRepository).save(any(WriteHistoryEntry.class));
    }

    @Test
    void acceptsNewerFencingTokenWhenGuardEnabled() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, true, 250));
        ProtectedResource before = new ProtectedResource("item:42", "val-A", "worker-A", 5L, Instant.now());
        ProtectedResource after = new ProtectedResource("item:42", "val-B", "worker-B", 6L, Instant.now());
        when(resourceRepository.findByResourceKey("item:42")).thenReturn(Optional.of(before), Optional.of(after));
        when(resourceRepository.updateWithFencingGuard("item:42", "worker-B", 6L, "val-B")).thenReturn(1);

        WriteResourceResponse resp = service.write("item:42", "worker-B", 6L, "val-B");

        assertThat(resp.accepted()).isTrue();
        assertThat(resp.staleToken()).isFalse();
        assertThat(resp.currentToken()).isEqualTo(6L);
        assertThat(resp.currentOwner()).isEqualTo("worker-B");
        verify(historyRepository).save(any(WriteHistoryEntry.class));
    }

    @Test
    void recordsCorruptionWhenFencingDisabledAndStaleTokenWrites() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, false, 250));
        ProtectedResource before = new ProtectedResource("item:42", "val-B", "worker-B", 10L, Instant.now());
        ProtectedResource after = new ProtectedResource("item:42", "stale-A", "worker-A", 9L, Instant.now());
        when(resourceRepository.findByResourceKey("item:42")).thenReturn(Optional.of(before), Optional.of(after));

        WriteResourceResponse resp = service.write("item:42", "worker-A", 9L, "stale-A");

        assertThat(resp.accepted()).isTrue();
        assertThat(resp.staleToken()).isTrue();
        assertThat(resp.fencingEnabled()).isFalse();
        assertThat(metricsService.snapshot(10L, 0, 3, 3).staleWritesCorrupted()).isEqualTo(1);
        verify(resourceRepository).updateUnguarded("item:42", "worker-A", 9L, "stale-A");
    }
}
