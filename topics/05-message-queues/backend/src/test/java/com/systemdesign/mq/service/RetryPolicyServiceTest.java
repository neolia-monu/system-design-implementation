package com.systemdesign.mq.service;

import com.systemdesign.mq.service.RetryPolicyService.Action;
import com.systemdesign.mq.service.RetryPolicyService.Decision;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RetryPolicyServiceTest {

    private final RetryPolicyService policy = new RetryPolicyService();

    @Test
    void succeedsWhenNoPoisonOrSimulatedFailure() {
        Decision decision = policy.decide(0, 3, false, false, 400L);

        assertEquals(Action.SUCCEED, decision.action());
        assertEquals(0, decision.nextAttempt());
        assertEquals(0L, decision.backoffMs());
        assertNull(decision.reason());
    }

    @Test
    void retriesWithExponentialBackoffBeforeMaxAttempts() {
        Decision first = policy.decide(0, 3, false, true, 400L);
        Decision second = policy.decide(1, 3, true, false, 400L);

        assertEquals(Action.RETRY, first.action());
        assertEquals(1, first.nextAttempt());
        assertEquals(400L, first.backoffMs());

        assertEquals(Action.RETRY, second.action());
        assertEquals(2, second.nextAttempt());
        assertEquals(800L, second.backoffMs());
    }

    @Test
    void deadLettersWhenMaxAttemptsExhausted() {
        Decision decision = policy.decide(2, 3, true, false, 400L);

        assertEquals(Action.DEAD_LETTER, decision.action());
        assertEquals(3, decision.nextAttempt());
        assertEquals(0L, decision.backoffMs());
        assertTrue(decision.reason().contains("DLQ"));
    }

    @Test
    void clampsBackoffToMinimumAndMaximumBounds() {
        assertEquals(50L, policy.calculateBackoffMs(10L, 1));
        assertEquals(RetryPolicyService.MAX_BACKOFF_MS, policy.calculateBackoffMs(5000L, 5));
    }
}
