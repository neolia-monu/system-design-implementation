package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.LockMode;
import com.systemdesign.locking.dto.ApiDtos.AcquireLockResponse;
import com.systemdesign.locking.dto.ApiDtos.LockConfigDto;
import com.systemdesign.locking.dto.ApiDtos.NodeHealthStatus;
import com.systemdesign.locking.dto.ApiDtos.NodeOperationResult;
import com.systemdesign.locking.dto.ApiDtos.NodesResponse;
import com.systemdesign.locking.dto.ApiDtos.RedisLockEntry;
import com.systemdesign.locking.dto.ApiDtos.RedisNodeLocks;
import com.systemdesign.locking.dto.ApiDtos.ReleaseLockResponse;
import com.systemdesign.locking.dto.ApiDtos.RenewLockResponse;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class DistributedLockService {

    public static final String LOCK_PREFIX = "lock:";

    private final List<LockNodeClient> nodes;
    private final LockConfigService configService;
    private final FencingTokenService fencingTokenService;
    private final LockMetricsService metricsService;

    public DistributedLockService(
            List<LockNodeClient> nodes,
            LockConfigService configService,
            FencingTokenService fencingTokenService,
            LockMetricsService metricsService) {
        this.nodes = nodes;
        this.configService = configService;
        this.fencingTokenService = fencingTokenService;
        this.metricsService = metricsService;
    }

    public static String toRedisKey(String resourceKey) {
        return resourceKey.startsWith(LOCK_PREFIX) ? resourceKey : LOCK_PREFIX + resourceKey;
    }

    public static int computeQuorum(int totalNodes) {
        return (totalNodes / 2) + 1;
    }

    public List<LockNodeClient> getNodes() {
        return nodes;
    }

    public LockNodeClient getNodeByIndex(int index) {
        return nodes.stream()
                .filter(n -> n.getIndex() == index)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Invalid Redis node index: " + index + " (expected 1..3)"));
    }

    public NodeHealthStatus setNodePartitioned(int index, boolean partitioned) {
        LockNodeClient node = getNodeByIndex(index);
        node.setPartitioned(partitioned);
        metricsService.recordEvent(
                "NETWORK",
                partitioned ? "WARN" : "OK",
                node.getName() + (partitioned ? " partitioned" : " healed"),
                partitioned
                        ? "Simulated network partition enabled; lock commands to " + node.getName() + " will fail."
                        : "Network link restored for " + node.getName() + "."
        );
        return node.health();
    }

    public NodesResponse getNodesStatus() {
        List<NodeHealthStatus> statuses = nodes.stream().map(LockNodeClient::health).toList();
        int available = (int) statuses.stream().filter(NodeHealthStatus::up).count();
        return new NodesResponse(statuses, available, computeQuorum(nodes.size()));
    }

    public AcquireLockResponse acquire(String resourceKey, String owner, Long requestedLeaseMs) {
        LockConfigDto cfg = configService.getConfig();
        LockMode mode = cfg.mode();
        long leaseMs = requestedLeaseMs != null ? requestedLeaseMs : cfg.defaultLeaseMs();
        String redisKey = toRedisKey(resourceKey);
        String lockValue = owner + ":" + UUID.randomUUID().toString().substring(0, 8);

        List<LockNodeClient> targets = (mode == LockMode.SINGLE_NODE)
                ? List.of(nodes.get(0))
                : nodes;
        int quorumRequired = (mode == LockMode.SINGLE_NODE) ? 1 : computeQuorum(targets.size());

        List<NodeOperationResult> nodeResults = new ArrayList<>();
        List<LockNodeClient> grantedNodes = new ArrayList<>();
        List<String> steps = new ArrayList<>();

        steps.add("Mode=" + mode + ", key=" + redisKey + ", owner=" + owner + ", lease=" + leaseMs + "ms, quorum=" + quorumRequired + "/" + targets.size());

        long startNanos = System.nanoTime();
        for (LockNodeClient node : targets) {
            long nodeStart = System.nanoTime();
            try {
                boolean ok = node.acquire(redisKey, lockValue, leaseMs);
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                if (ok) {
                    grantedNodes.add(node);
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), true, false, "ACQUIRE", lat, "SET NX PX granted"));
                    steps.add(node.getName() + ": GRANTED in " + lat + "ms");
                } else {
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, false, "ACQUIRE", lat, "Already held by another owner"));
                    steps.add(node.getName() + ": DENIED (lock already held)");
                }
            } catch (Exception ex) {
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                boolean part = node.isPartitioned();
                nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, part, "ACQUIRE", lat, ex.getMessage()));
                steps.add(node.getName() + ": FAILED (" + (part ? "PARTITIONED" : "ERROR") + ") — " + ex.getMessage());
            }
        }

        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000;
        long validityMs = leaseMs - elapsedMs - (mode == LockMode.REDLOCK_QUORUM ? cfg.clockDriftAllowanceMs() : 0);
        boolean quorumMet = grantedNodes.size() >= quorumRequired;
        boolean timingValid = validityMs > 0;
        boolean acquired = quorumMet && timingValid;
        boolean rolledBack = false;
        Long fencingToken = null;

        if (acquired) {
            fencingToken = fencingTokenService.nextToken();
            steps.add("Quorum SATISFIED (" + grantedNodes.size() + "/" + targets.size() + "), validity=" + validityMs + "ms. Issued fencingToken=" + fencingToken);
            metricsService.recordAcquire(true, false);
            metricsService.recordEvent(
                    "LOCK",
                    "OK",
                    owner + " acquired " + resourceKey + " (token #" + fencingToken + ")",
                    mode + " " + grantedNodes.size() + "/" + targets.size() + " nodes in " + elapsedMs + "ms"
            );
        } else {
            String reason = !quorumMet
                    ? "Quorum NOT met (" + grantedNodes.size() + "/" + targets.size() + ", need " + quorumRequired + ")"
                    : "Elapsed time + clock drift exhausted lease validity (" + validityMs + "ms)";
            steps.add(reason);

            if (!grantedNodes.isEmpty()) {
                rolledBack = true;
                steps.add("Rolling back " + grantedNodes.size() + " partial lock(s) via compare-and-delete Lua...");
                for (LockNodeClient node : grantedNodes) {
                    long rbStart = System.nanoTime();
                    try {
                        boolean released = node.release(redisKey, lockValue);
                        long rbLat = (System.nanoTime() - rbStart) / 1_000_000;
                        nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), released, false, "ROLLBACK", rbLat, released ? "Partial lock rolled back" : "Lock expired before rollback"));
                        steps.add(node.getName() + ": ROLLBACK " + (released ? "OK" : "NO-OP"));
                    } catch (Exception ex) {
                        long rbLat = (System.nanoTime() - rbStart) / 1_000_000;
                        nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, node.isPartitioned(), "ROLLBACK", rbLat, ex.getMessage()));
                        steps.add(node.getName() + ": ROLLBACK ERROR — " + ex.getMessage());
                    }
                }
            }
            metricsService.recordAcquire(false, rolledBack);
            metricsService.recordEvent(
                    "LOCK",
                    rolledBack ? "WARN" : "ERROR",
                    owner + " failed to acquire " + resourceKey,
                    reason + (rolledBack ? " (partial locks rolled back)" : "")
            );
        }

        return new AcquireLockResponse(
                acquired,
                mode,
                resourceKey,
                owner,
                lockValue,
                fencingToken,
                leaseMs,
                Math.max(0, validityMs),
                grantedNodes.size(),
                quorumRequired,
                rolledBack,
                elapsedMs,
                nodeResults,
                steps
        );
    }

    public RenewLockResponse renew(String resourceKey, String owner, String lockValue, Long requestedLeaseMs) {
        LockConfigDto cfg = configService.getConfig();
        LockMode mode = cfg.mode();
        long leaseMs = requestedLeaseMs != null ? requestedLeaseMs : cfg.defaultLeaseMs();
        String redisKey = toRedisKey(resourceKey);

        List<LockNodeClient> targets = (mode == LockMode.SINGLE_NODE)
                ? List.of(nodes.get(0))
                : nodes;
        int quorumRequired = (mode == LockMode.SINGLE_NODE) ? 1 : computeQuorum(targets.size());

        List<NodeOperationResult> nodeResults = new ArrayList<>();
        List<String> steps = new ArrayList<>();
        int renewedCount = 0;

        long startNanos = System.nanoTime();
        for (LockNodeClient node : targets) {
            long nodeStart = System.nanoTime();
            try {
                boolean ok = node.renew(redisKey, lockValue, leaseMs);
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                if (ok) {
                    renewedCount++;
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), true, false, "RENEW", lat, "PEXPIRE extended to " + leaseMs + "ms"));
                    steps.add(node.getName() + ": RENEWED +" + leaseMs + "ms");
                } else {
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, false, "RENEW", lat, "Owner token mismatch or key expired"));
                    steps.add(node.getName() + ": DENIED (token mismatch or expired)");
                }
            } catch (Exception ex) {
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, node.isPartitioned(), "RENEW", lat, ex.getMessage()));
                steps.add(node.getName() + ": ERROR — " + ex.getMessage());
            }
        }
        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000;
        boolean renewed = renewedCount >= quorumRequired;

        metricsService.recordRenew(renewed);
        metricsService.recordEvent(
                "RENEW",
                renewed ? "OK" : "WARN",
                owner + (renewed ? " renewed " : " failed to renew ") + resourceKey,
                renewedCount + "/" + targets.size() + " nodes renewed via Lua compare-and-pexpire"
        );

        return new RenewLockResponse(
                renewed,
                mode,
                resourceKey,
                owner,
                lockValue,
                leaseMs,
                renewedCount,
                quorumRequired,
                elapsedMs,
                nodeResults,
                steps
        );
    }

    public ReleaseLockResponse release(String resourceKey, String owner, String lockValue) {
        LockConfigDto cfg = configService.getConfig();
        LockMode mode = cfg.mode();
        String redisKey = toRedisKey(resourceKey);

        List<LockNodeClient> targets = (mode == LockMode.SINGLE_NODE)
                ? List.of(nodes.get(0))
                : nodes;

        List<NodeOperationResult> nodeResults = new ArrayList<>();
        List<String> steps = new ArrayList<>();
        int releasedCount = 0;

        long startNanos = System.nanoTime();
        for (LockNodeClient node : targets) {
            long nodeStart = System.nanoTime();
            try {
                boolean ok = node.release(redisKey, lockValue);
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                if (ok) {
                    releasedCount++;
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), true, false, "RELEASE", lat, "Compare-and-delete removed key"));
                    steps.add(node.getName() + ": RELEASED (owner token matched)");
                } else {
                    nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, false, "RELEASE", lat, "Owner token mismatch or key already expired"));
                    steps.add(node.getName() + ": SKIPPED (not owner or expired)");
                }
            } catch (Exception ex) {
                long lat = (System.nanoTime() - nodeStart) / 1_000_000;
                nodeResults.add(new NodeOperationResult(node.getIndex(), node.getName(), false, node.isPartitioned(), "RELEASE", lat, ex.getMessage()));
                steps.add(node.getName() + ": ERROR — " + ex.getMessage());
            }
        }
        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000;
        boolean released = releasedCount > 0;

        metricsService.recordRelease(released);
        metricsService.recordEvent(
                "RELEASE",
                released ? "OK" : "WARN",
                owner + (released ? " released " : " could not release ") + resourceKey,
                releasedCount + "/" + targets.size() + " nodes cleared via atomic Lua compare-and-delete"
        );

        return new ReleaseLockResponse(
                released,
                mode,
                resourceKey,
                owner,
                lockValue,
                releasedCount,
                targets.size(),
                elapsedMs,
                nodeResults,
                steps
        );
    }

    public List<RedisNodeLocks> inspectAllNodes() {
        List<RedisNodeLocks> result = new ArrayList<>(nodes.size());
        for (LockNodeClient node : nodes) {
            try {
                List<RedisLockEntry> locks = node.listLocks(LOCK_PREFIX + "*");
                result.add(new RedisNodeLocks(node.getIndex(), node.getName(), true, node.isPartitioned(), locks, null));
            } catch (Exception ex) {
                result.add(new RedisNodeLocks(node.getIndex(), node.getName(), false, node.isPartitioned(), List.of(), ex.getMessage()));
            }
        }
        return result;
    }

    public int countActiveLockKeys() {
        Set<String> distinct = new HashSet<>();
        for (LockNodeClient node : nodes) {
            try {
                for (RedisLockEntry entry : node.listLocks(LOCK_PREFIX + "*")) {
                    distinct.add(entry.key());
                }
            } catch (Exception ignored) {
                // Node unreachable; skip for active count
            }
        }
        return distinct.size();
    }
}
