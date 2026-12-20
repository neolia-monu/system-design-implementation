package com.systemdesign.mq.service;

import org.springframework.stereotype.Service;

@Service
public class RetryPolicyService {

    public static final long MAX_BACKOFF_MS = 10_000L;

    public enum Action {
        SUCCEED,
        RETRY,
        DEAD_LETTER
    }

    public record Decision(Action action, int nextAttempt, long backoffMs, String reason) {
    }

    public Decision decide(int currentAttempt, int maxRetries, boolean poison, boolean simulatedFailure, long baseBackoffMs) {
        if (!poison && !simulatedFailure) {
            return new Decision(Action.SUCCEED, currentAttempt, 0L, null);
        }

        String reason = poison
                ? "Poison pill payload rejected by order validator"
                : "Transient downstream payment failure (simulated)";

        int nextAttempt = currentAttempt + 1;
        if (nextAttempt >= maxRetries) {
            return new Decision(
                    Action.DEAD_LETTER,
                    nextAttempt,
                    0L,
                    reason + " (exhausted " + nextAttempt + "/" + maxRetries + " attempts -> DLQ)"
            );
        }

        long backoff = calculateBackoffMs(baseBackoffMs, nextAttempt);
        return new Decision(Action.RETRY, nextAttempt, backoff, reason);
    }

    public long calculateBackoffMs(long baseBackoffMs, int attemptNumber) {
        long safeBase = Math.max(50L, baseBackoffMs);
        int exponent = Math.max(0, Math.min(attemptNumber - 1, 10));
        long computed = safeBase * (1L << exponent);
        return Math.min(computed, MAX_BACKOFF_MS);
    }
}
