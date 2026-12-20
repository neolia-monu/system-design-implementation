package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.LockMode;
import com.systemdesign.locking.dto.ApiDtos.AcquireLockResponse;
import com.systemdesign.locking.dto.ApiDtos.ContentionExperimentResponse;
import com.systemdesign.locking.dto.ApiDtos.ContentionWorkerResult;
import com.systemdesign.locking.dto.ApiDtos.GcPauseExperimentResponse;
import com.systemdesign.locking.dto.ApiDtos.QuorumPartitionResponse;
import com.systemdesign.locking.dto.ApiDtos.TimelineEvent;
import com.systemdesign.locking.dto.ApiDtos.WriteResourceResponse;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

@Service
public class ExperimentService {

    private final DistributedLockService lockService;
    private final ProtectedResourceService resourceService;
    private final LockConfigService configService;
    private final LockMetricsService metricsService;

    public ExperimentService(
            DistributedLockService lockService,
            ProtectedResourceService resourceService,
            LockConfigService configService,
            LockMetricsService metricsService) {
        this.lockService = lockService;
        this.resourceService = resourceService;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    /**
     * Reproduces Martin Kleppmann's GC-pause split-brain critique:
     * 1. Worker A acquires lock with short TTL and token N.
     * 2. Worker A pauses past TTL expiry (simulated GC stop-the-world).
     * 3. Worker B acquires lock with token N+1 and writes value_B to PostgreSQL.
     * 4. Worker A wakes up (still thinking it holds the lock) and writes value_A with stale token N.
     *    - Fencing ON  -> PostgreSQL rejects stale write (409). Safe!
     *    - Fencing OFF -> PostgreSQL accepts stale write. Silent data corruption!
     */
    public GcPauseExperimentResponse runGcPauseSplitBrain(String resourceKey, Long requestedLeaseMs) {
        String key = (resourceKey == null || resourceKey.isBlank()) ? "inventory:item-42" : resourceKey;
        long leaseMs = requestedLeaseMs != null ? Math.max(250, Math.min(2000, requestedLeaseMs)) : 500L;
        long pauseMs = leaseMs + 180L;
        boolean fencingEnabled = configService.getConfig().fencingTokensEnabled();

        List<TimelineEvent> timeline = new ArrayList<>();
        long t0 = System.currentTimeMillis();

        // Step 1: Worker A acquires lock
        AcquireLockResponse lockA = lockService.acquire(key, "worker-A", leaseMs);
        if (!lockA.acquired() || lockA.fencingToken() == null) {
            throw new IllegalStateException("Worker A could not acquire initial lock for experiment (check partitions / active lock).");
        }
        long tokenA = lockA.fencingToken();
        timeline.add(new TimelineEvent(
                System.currentTimeMillis() - t0,
                "worker-A",
                "ACQUIRE",
                "OK",
                "Acquired lock (lease=" + leaseMs + "ms, fencingToken=" + tokenA + ") across " + lockA.nodesGranted() + " node(s)."
        ));

        // Step 2: Worker A enters stop-the-world GC pause past lease TTL
        timeline.add(new TimelineEvent(
                System.currentTimeMillis() - t0,
                "worker-A",
                "GC_PAUSE",
                "WARN",
                "Stop-the-world GC pause started (" + pauseMs + "ms > lease " + leaseMs + "ms). Lock will expire silently!"
        ));
        try {
            Thread.sleep(pauseMs);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("GC pause simulation interrupted", ie);
        }

        // Step 3: Worker B legitimately acquires expired lock with token N+1
        AcquireLockResponse lockB = lockService.acquire(key, "worker-B", Math.max(1000L, leaseMs * 2));
        if (!lockB.acquired() || lockB.fencingToken() == null) {
            throw new IllegalStateException("Worker B could not acquire expired lock after Worker A paused.");
        }
        long tokenB = lockB.fencingToken();
        timeline.add(new TimelineEvent(
                System.currentTimeMillis() - t0,
                "worker-B",
                "ACQUIRE",
                "OK",
                "Lease expired! Worker B acquired lock with higher fencingToken=" + tokenB + "."
        ));

        // Worker B writes fresh value
        String valueB = "stock=90;writer=worker-B;tok=" + tokenB;
        WriteResourceResponse writeB = resourceService.write(key, "worker-B", tokenB, valueB);
        timeline.add(new TimelineEvent(
                System.currentTimeMillis() - t0,
                "worker-B",
                "WRITE",
                writeB.accepted() ? "OK" : "ERROR",
                "Wrote \"" + valueB + "\" with token=" + tokenB + " -> " + (writeB.accepted() ? "COMMITTED" : "FAILED")
        ));

        // Step 4: Worker A wakes up and blindly writes stale value with token N
        String valueA = "stock=99-STALE;writer=worker-A;tok=" + tokenA;
        WriteResourceResponse writeA = resourceService.write(key, "worker-A", tokenA, valueA);
        boolean staleBlocked = !writeA.accepted();
        boolean dataCorrupted = writeA.accepted();

        timeline.add(new TimelineEvent(
                System.currentTimeMillis() - t0,
                "worker-A",
                "ZOMBIE_WRITE",
                staleBlocked ? "BLOCKED" : "CORRUPTED",
                staleBlocked
                        ? "Woke up and tried stale token=" + tokenA + " -> REJECTED by Postgres fencing gate (409)! Data preserved."
                        : "Woke up and tried stale token=" + tokenA + " -> OVERWROTE Worker B's committed write (DATA CORRUPTION)!"
        ));

        // Clean up Worker B's lock so subsequent experiments start cleanly
        lockService.release(key, "worker-B", lockB.lockValue());

        String verdict = staleBlocked
                ? "SAFE: Fencing token guard rejected zombie Worker A (token " + tokenA + " < " + tokenB + "). Worker B's write remained intact."
                : "CORRUPTED: With fencing tokens OFF, zombie Worker A silently overwrote Worker B's newer write (token " + tokenB + " -> " + tokenA + ")!";

        metricsService.recordEvent("EXPERIMENT", staleBlocked ? "OK" : "ERROR", "GC-Pause Split-Brain finished", verdict);

        return new GcPauseExperimentResponse(
                key,
                leaseMs,
                pauseMs,
                fencingEnabled,
                dataCorrupted,
                staleBlocked,
                tokenA,
                tokenB,
                valueA,
                valueB,
                writeA.currentValue(),
                writeA.currentOwner(),
                writeA.currentToken(),
                verdict,
                timeline
        );
    }

    /**
     * Launches N concurrent workers racing to acquire the same lock simultaneously.
     */
    public ContentionExperimentResponse runContentionRace(String resourceKey, Integer workersInput) {
        String baseKey = (resourceKey == null || resourceKey.isBlank()) ? "race:item-42" : resourceKey;
        String raceKey = baseKey + ":race";
        int workers = workersInput != null ? Math.max(2, Math.min(32, workersInput)) : 8;
        LockMode mode = configService.getConfig().mode();

        CountDownLatch ready = new CountDownLatch(workers);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<WorkerRaceOutcome>> futures = new ArrayList<>(workers);
        long raceStart = System.nanoTime();

        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 1; i <= workers; i++) {
                final String workerName = "worker-" + i;
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    AcquireLockResponse resp = lockService.acquire(raceKey, workerName, 3000L);
                    return new WorkerRaceOutcome(workerName, resp);
                }));
            }
            ready.await();
            start.countDown();

            List<ContentionWorkerResult> results = new ArrayList<>(workers);
            String winner = null;
            Long winnerToken = null;
            String winnerLockValue = null;
            int winnersCount = 0;

            for (Future<WorkerRaceOutcome> future : futures) {
                WorkerRaceOutcome outcome = future.get();
                AcquireLockResponse r = outcome.response();
                if (r.acquired()) {
                    winnersCount++;
                    winner = outcome.worker();
                    winnerToken = r.fencingToken();
                    winnerLockValue = r.lockValue();
                }
                results.add(new ContentionWorkerResult(
                        outcome.worker(),
                        r.acquired(),
                        r.fencingToken(),
                        r.nodesGranted(),
                        r.elapsedMs(),
                        r.acquired()
                                ? "WON lock across " + r.nodesGranted() + " node(s)"
                                : "LOST contention" + (r.rolledBack() ? " (partial rolled back)" : "")
                ));
            }

            if (winner != null && winnerLockValue != null) {
                lockService.release(raceKey, winner, winnerLockValue);
            }

            long totalElapsedMs = (System.nanoTime() - raceStart) / 1_000_000;
            metricsService.recordEvent(
                    "EXPERIMENT",
                    winnersCount == 1 ? "OK" : "WARN",
                    "Contention race (" + workers + " workers): " + winnersCount + " winner",
                    "Winner=" + winner + ", token=" + winnerToken + ", elapsed=" + totalElapsedMs + "ms"
            );

            return new ContentionExperimentResponse(
                    raceKey,
                    mode,
                    workers,
                    winnersCount,
                    workers - winnersCount,
                    winner,
                    winnerToken,
                    totalElapsedMs,
                    results
            );
        } catch (Exception ex) {
            throw new IllegalStateException("Contention experiment failed: " + ex.getMessage(), ex);
        }
    }

    /**
     * Tests Redlock quorum tolerance by partitioning `partitionCount` Redis nodes temporarily,
     * attempting a lock acquire, rolling back/releasing cleanly, and restoring prior partition state.
     */
    public QuorumPartitionResponse runQuorumPartition(int partitionCount) {
        int clamped = Math.max(0, Math.min(3, partitionCount));
        List<LockNodeClient> allNodes = lockService.getNodes();
        boolean[] previousStates = new boolean[allNodes.size()];
        for (int i = 0; i < allNodes.size(); i++) {
            previousStates[i] = allNodes.get(i).isPartitioned();
        }

        String testKey = "quorum-test:" + System.currentTimeMillis();
        AcquireLockResponse acquire;
        try {
            // Apply temporary partitions from the tail (e.g., node 3, then node 2, then node 1)
            for (int i = 0; i < allNodes.size(); i++) {
                boolean shouldPartition = i >= (allNodes.size() - clamped);
                allNodes.get(i).setPartitioned(shouldPartition);
            }

            acquire = lockService.acquire(testKey, "quorum-probe", 2000L);
            if (acquire.acquired()) {
                lockService.release(testKey, "quorum-probe", acquire.lockValue());
            }
        } finally {
            for (int i = 0; i < allNodes.size(); i++) {
                allNodes.get(i).setPartitioned(previousStates[i]);
            }
        }

        int available = allNodes.size() - clamped;
        String verdict = acquire.acquired()
                ? "QUORUM HELD: With " + clamped + " node(s) partitioned (" + available + "/3 available), acquire succeeded with " + acquire.nodesGranted() + "/" + allNodes.size() + " grants."
                : "QUORUM LOST (SAFE FAIL): With " + clamped + " node(s) partitioned (" + available + "/3 available), acquire failed (need " + acquire.quorumRequired() + ")." + (acquire.rolledBack() ? " Partial lock rolled back!" : "");

        metricsService.recordEvent("EXPERIMENT", acquire.acquired() ? "OK" : "WARN", "Quorum partition (" + clamped + " down)", verdict);

        return new QuorumPartitionResponse(
                clamped,
                available,
                acquire.quorumRequired(),
                acquire.acquired(),
                acquire.rolledBack(),
                acquire.nodesGranted(),
                verdict,
                acquire.nodeResults(),
                acquire.steps(),
                true
        );
    }

    private record WorkerRaceOutcome(String worker, AcquireLockResponse response) {
    }
}
