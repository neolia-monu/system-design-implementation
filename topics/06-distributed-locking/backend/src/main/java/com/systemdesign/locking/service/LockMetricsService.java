package com.systemdesign.locking.service;

import com.systemdesign.locking.dto.ApiDtos.EventLogEntry;
import com.systemdesign.locking.dto.ApiDtos.MetricsResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class LockMetricsService {

    private static final int MAX_EVENTS = 60;

    private final AtomicLong acquireAttempts = new AtomicLong();
    private final AtomicLong acquireSuccesses = new AtomicLong();
    private final AtomicLong acquireFailures = new AtomicLong();
    private final AtomicLong rollbacks = new AtomicLong();
    private final AtomicLong renewAttempts = new AtomicLong();
    private final AtomicLong renewSuccesses = new AtomicLong();
    private final AtomicLong releaseAttempts = new AtomicLong();
    private final AtomicLong releaseSuccesses = new AtomicLong();
    private final AtomicLong writeAttempts = new AtomicLong();
    private final AtomicLong writeAccepted = new AtomicLong();
    private final AtomicLong staleWritesBlocked = new AtomicLong();
    private final AtomicLong staleWritesCorrupted = new AtomicLong();

    private final Deque<EventLogEntry> events = new ArrayDeque<>(MAX_EVENTS);

    public void recordAcquire(boolean success, boolean rolledBack) {
        acquireAttempts.incrementAndGet();
        if (success) {
            acquireSuccesses.incrementAndGet();
        } else {
            acquireFailures.incrementAndGet();
        }
        if (rolledBack) {
            rollbacks.incrementAndGet();
        }
    }

    public void recordRenew(boolean success) {
        renewAttempts.incrementAndGet();
        if (success) {
            renewSuccesses.incrementAndGet();
        }
    }

    public void recordRelease(boolean success) {
        releaseAttempts.incrementAndGet();
        if (success) {
            releaseSuccesses.incrementAndGet();
        }
    }

    public void recordWrite(boolean accepted, boolean staleToken, boolean fencingEnabled) {
        writeAttempts.incrementAndGet();
        if (accepted) {
            writeAccepted.incrementAndGet();
            if (staleToken && !fencingEnabled) {
                staleWritesCorrupted.incrementAndGet();
            }
        } else if (staleToken) {
            staleWritesBlocked.incrementAndGet();
        }
    }

    public synchronized void recordEvent(String category, String status, String summary, String detail) {
        events.addFirst(new EventLogEntry(Instant.now(), category, status, summary, detail));
        while (events.size() > MAX_EVENTS) {
            events.removeLast();
        }
    }

    public synchronized List<EventLogEntry> getRecentEvents() {
        return new ArrayList<>(events);
    }

    public synchronized void reset() {
        acquireAttempts.set(0);
        acquireSuccesses.set(0);
        acquireFailures.set(0);
        rollbacks.set(0);
        renewAttempts.set(0);
        renewSuccesses.set(0);
        releaseAttempts.set(0);
        releaseSuccesses.set(0);
        writeAttempts.set(0);
        writeAccepted.set(0);
        staleWritesBlocked.set(0);
        staleWritesCorrupted.set(0);
        events.clear();
    }

    public MetricsResponse snapshot(long currentFencingToken, int activeLeases, int redisNodesUp, int redisNodesAvailable) {
        return new MetricsResponse(
                acquireAttempts.get(),
                acquireSuccesses.get(),
                acquireFailures.get(),
                rollbacks.get(),
                renewAttempts.get(),
                renewSuccesses.get(),
                releaseAttempts.get(),
                releaseSuccesses.get(),
                writeAttempts.get(),
                writeAccepted.get(),
                staleWritesBlocked.get(),
                staleWritesCorrupted.get(),
                currentFencingToken,
                activeLeases,
                redisNodesUp,
                redisNodesAvailable,
                getRecentEvents()
        );
    }
}
