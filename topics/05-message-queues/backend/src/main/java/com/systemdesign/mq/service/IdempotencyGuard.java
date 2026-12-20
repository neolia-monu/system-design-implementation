package com.systemdesign.mq.service;

import com.systemdesign.mq.model.IdempotencyKeyEntity;
import com.systemdesign.mq.repository.IdempotencyKeyRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class IdempotencyGuard {

    public enum ClaimResult {
        CLAIMED_FIRST,
        DUPLICATE_BLOCKED,
        DUPLICATE_ALLOWED
    }

    private final IdempotencyKeyRepository repository;

    public IdempotencyGuard(IdempotencyKeyRepository repository) {
        this.repository = repository;
    }

    /**
     * Checks and claims an idempotency key.
     * When idempotency is enabled, duplicate keys are blocked via primary-key check + unique constraint fallback.
     * When idempotency is disabled, duplicates are allowed so the lab can demonstrate duplicate processing.
     */
    public ClaimResult checkAndClaim(String idempotencyKey, String orderId, UUID messageId, String consumerName, boolean idempotencyEnabled) {
        boolean alreadyExists = repository.existsById(idempotencyKey);

        if (!idempotencyEnabled) {
            if (!alreadyExists) {
                tryInsert(idempotencyKey, orderId, messageId, consumerName);
                return ClaimResult.CLAIMED_FIRST;
            }
            return ClaimResult.DUPLICATE_ALLOWED;
        }

        if (alreadyExists) {
            return ClaimResult.DUPLICATE_BLOCKED;
        }

        boolean inserted = tryInsert(idempotencyKey, orderId, messageId, consumerName);
        return inserted ? ClaimResult.CLAIMED_FIRST : ClaimResult.DUPLICATE_BLOCKED;
    }

    public long totalKeys() {
        return repository.count();
    }

    private boolean tryInsert(String idempotencyKey, String orderId, UUID messageId, String consumerName) {
        try {
            repository.saveAndFlush(new IdempotencyKeyEntity(
                    idempotencyKey,
                    orderId,
                    messageId,
                    consumerName,
                    Instant.now()
            ));
            return true;
        } catch (DataIntegrityViolationException ex) {
            return false;
        }
    }
}
