package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.LockMode;
import com.systemdesign.locking.dto.ApiDtos.AcquireLockResponse;
import com.systemdesign.locking.dto.ApiDtos.LockConfigDto;
import com.systemdesign.locking.dto.ApiDtos.ReleaseLockResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DistributedLockServiceTest {

    @Mock
    private LockNodeClient node1;
    @Mock
    private LockNodeClient node2;
    @Mock
    private LockNodeClient node3;
    @Mock
    private LockConfigService configService;
    @Mock
    private FencingTokenService fencingTokenService;

    private LockMetricsService metricsService;
    private DistributedLockService service;

    @BeforeEach
    void setUp() {
        metricsService = new LockMetricsService();
        service = new DistributedLockService(
                List.of(node1, node2, node3),
                configService,
                fencingTokenService,
                metricsService
        );

        lenient().when(node1.getIndex()).thenReturn(1);
        lenient().when(node1.getName()).thenReturn("redis-1");
        lenient().when(node2.getIndex()).thenReturn(2);
        lenient().when(node2.getName()).thenReturn("redis-2");
        lenient().when(node3.getIndex()).thenReturn(3);
        lenient().when(node3.getName()).thenReturn("redis-3");
    }

    @Test
    void computesQuorumMajorityAccurately() {
        assertThat(DistributedLockService.computeQuorum(1)).isEqualTo(1);
        assertThat(DistributedLockService.computeQuorum(2)).isEqualTo(2);
        assertThat(DistributedLockService.computeQuorum(3)).isEqualTo(2);
        assertThat(DistributedLockService.computeQuorum(5)).isEqualTo(3);
    }

    @Test
    void acquiresRedlockWhenMajorityGrantsDespiteOnePartition() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, true, 250));
        when(node1.acquire(eq("lock:order:1"), anyString(), eq(5000L))).thenReturn(true);
        when(node2.acquire(eq("lock:order:1"), anyString(), eq(5000L))).thenReturn(true);
        when(node3.isPartitioned()).thenReturn(true);
        when(node3.acquire(eq("lock:order:1"), anyString(), eq(5000L)))
                .thenThrow(new IllegalStateException("partitioned"));
        when(fencingTokenService.nextToken()).thenReturn(7L);

        AcquireLockResponse resp = service.acquire("order:1", "worker-A", 5000L);

        assertThat(resp.acquired()).isTrue();
        assertThat(resp.nodesGranted()).isEqualTo(2);
        assertThat(resp.quorumRequired()).isEqualTo(2);
        assertThat(resp.rolledBack()).isFalse();
        assertThat(resp.fencingToken()).isEqualTo(7L);
        verify(node1, never()).release(anyString(), anyString());
        verify(node2, never()).release(anyString(), anyString());
    }

    @Test
    void rollsBackPartialLocksWhenQuorumFails() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, true, 250));
        when(node1.acquire(eq("lock:order:2"), anyString(), eq(5000L))).thenReturn(true);
        when(node1.release(eq("lock:order:2"), anyString())).thenReturn(true);
        when(node2.acquire(eq("lock:order:2"), anyString(), eq(5000L))).thenReturn(false);
        when(node3.isPartitioned()).thenReturn(true);
        when(node3.acquire(eq("lock:order:2"), anyString(), eq(5000L)))
                .thenThrow(new IllegalStateException("partitioned"));

        AcquireLockResponse resp = service.acquire("order:2", "worker-B", 5000L);

        assertThat(resp.acquired()).isFalse();
        assertThat(resp.rolledBack()).isTrue();
        assertThat(resp.fencingToken()).isNull();
        assertThat(resp.nodesGranted()).isEqualTo(1);
        verify(node1).release(eq("lock:order:2"), eq(resp.lockValue()));
        verify(node2, never()).release(anyString(), anyString());
        verify(fencingTokenService, never()).nextToken();
    }

    @Test
    void singleNodeModeTargetsOnlyFirstNode() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.SINGLE_NODE, 3000, true, 250));
        when(node1.acquire(eq("lock:item:9"), anyString(), eq(3000L))).thenReturn(true);
        when(fencingTokenService.nextToken()).thenReturn(1L);

        AcquireLockResponse resp = service.acquire("item:9", "worker-A", 3000L);

        assertThat(resp.acquired()).isTrue();
        assertThat(resp.quorumRequired()).isEqualTo(1);
        verify(node2, never()).acquire(anyString(), anyString(), anyLong());
        verify(node3, never()).acquire(anyString(), anyString(), anyLong());
    }

    @Test
    void releaseReportsOwnerMismatchSafely() {
        when(configService.getConfig()).thenReturn(new LockConfigDto(LockMode.REDLOCK_QUORUM, 5000, true, 250));
        when(node1.release("lock:order:3", "wrong-owner:1234")).thenReturn(false);
        when(node2.release("lock:order:3", "wrong-owner:1234")).thenReturn(false);
        when(node3.release("lock:order:3", "wrong-owner:1234")).thenReturn(false);

        ReleaseLockResponse resp = service.release("order:3", "wrong-owner", "wrong-owner:1234");

        assertThat(resp.released()).isFalse();
        assertThat(resp.nodesReleased()).isZero();
        assertThat(resp.nodesChecked()).isEqualTo(3);
    }
}
