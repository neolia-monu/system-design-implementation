package com.systemdesign.mq.service;

import com.systemdesign.mq.model.IdempotencyKeyEntity;
import com.systemdesign.mq.repository.IdempotencyKeyRepository;
import com.systemdesign.mq.service.IdempotencyGuard.ClaimResult;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IdempotencyGuardTest {

    @Mock
    private IdempotencyKeyRepository repository;

    @InjectMocks
    private IdempotencyGuard guard;

    @Test
    void claimsFirstOccurrenceWhenEnabled() {
        when(repository.existsById("idem-1")).thenReturn(false);

        ClaimResult result = guard.checkAndClaim("idem-1", "ORD-1", UUID.randomUUID(), "worker-a", true);

        assertEquals(ClaimResult.CLAIMED_FIRST, result);
        verify(repository).saveAndFlush(any(IdempotencyKeyEntity.class));
    }

    @Test
    void blocksExistingKeyWhenEnabled() {
        when(repository.existsById("idem-dup")).thenReturn(true);

        ClaimResult result = guard.checkAndClaim("idem-dup", "ORD-1", UUID.randomUUID(), "worker-a", true);

        assertEquals(ClaimResult.DUPLICATE_BLOCKED, result);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void blocksOnConcurrentInsertConstraintViolation() {
        when(repository.existsById("idem-race")).thenReturn(false);
        when(repository.saveAndFlush(any(IdempotencyKeyEntity.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"));

        ClaimResult result = guard.checkAndClaim("idem-race", "ORD-2", UUID.randomUUID(), "worker-b", true);

        assertEquals(ClaimResult.DUPLICATE_BLOCKED, result);
    }

    @Test
    void allowsDuplicateWhenGuardDisabled() {
        when(repository.existsById("idem-off")).thenReturn(true);

        ClaimResult result = guard.checkAndClaim("idem-off", "ORD-3", UUID.randomUUID(), "worker-c", false);

        assertEquals(ClaimResult.DUPLICATE_ALLOWED, result);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void returnsTotalKeyCountFromRepository() {
        when(repository.count()).thenReturn(7L);

        assertEquals(7L, guard.totalKeys());
    }
}
