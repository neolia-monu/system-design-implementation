package com.systemdesign.consistenthashing.service;

import com.systemdesign.consistenthashing.config.ShardProperties;
import com.systemdesign.consistenthashing.core.ConsistentHashRing;
import com.systemdesign.consistenthashing.core.HashFunction;
import com.systemdesign.consistenthashing.model.ApiModels;
import com.systemdesign.consistenthashing.model.HashMode;
import com.systemdesign.consistenthashing.model.LabConfig;
import com.systemdesign.consistenthashing.model.MigrationEvent;
import com.systemdesign.consistenthashing.model.NodeActionResult;
import com.systemdesign.consistenthashing.model.RingLookupTrace;
import com.systemdesign.consistenthashing.model.VirtualNode;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class ConsistentHashingService {

    private static final int MAX_RECENT_MIGRATIONS = 80;
    private static final int MAX_RECENT_COMMANDS = 80;
    private static final int[] VNODE_SWEEP_STEPS = {1, 5, 10, 25, 50, 100, 150, 200};

    private final RedisShardManager shardManager;
    private final Object stateLock = new Object();

    private LabConfig config = LabConfig.defaults();
    private ConsistentHashRing ring = new ConsistentHashRing(config.virtualNodesPerNode());
    private volatile RingLookupTrace lastLookupTrace;

    private final AtomicLong totalGets = new AtomicLong();
    private final AtomicLong getHits = new AtomicLong();
    private final AtomicLong getMisses = new AtomicLong();
    private final AtomicLong totalPuts = new AtomicLong();
    private final AtomicLong totalKeysSeeded = new AtomicLong();
    private final AtomicLong totalMigrations = new AtomicLong();
    private final AtomicLong totalNodeJoins = new AtomicLong();
    private final AtomicLong totalNodeLeaves = new AtomicLong();
    private final AtomicLong totalFlushes = new AtomicLong();
    private final AtomicLong totalLookupNanos = new AtomicLong();
    private final AtomicLong totalLookupCount = new AtomicLong();
    private final AtomicInteger saltCursor = new AtomicInteger();

    private final Map<String, AtomicLong> hitsByShard = new ConcurrentHashMap<>();
    private final Map<String, AtomicLong> putsByShard = new ConcurrentHashMap<>();
    private final Deque<MigrationEvent> recentMigrations = new ArrayDeque<>();
    private final Deque<ApiModels.CommandLogEntry> recentCommands = new ArrayDeque<>();

    public ConsistentHashingService(RedisShardManager shardManager) {
        this.shardManager = shardManager;
    }

    @PostConstruct
    public void initRing() {
        synchronized (stateLock) {
            for (ShardProperties.ShardDefinition def : shardManager.getDefinitions()) {
                hitsByShard.computeIfAbsent(def.getId(), ignored -> new AtomicLong());
                putsByShard.computeIfAbsent(def.getId(), ignored -> new AtomicLong());
                if (def.isActiveByDefault()) {
                    ring.addNode(def.getId());
                }
            }
        }
    }

    public ApiModels.HealthResponse health() {
        Map<String, ApiModels.ShardHealth> shards = new LinkedHashMap<>();
        int upCount = 0;
        List<String> activeSnapshot;
        synchronized (stateLock) {
            activeSnapshot = ring.getActiveNodes();
        }
        for (ShardProperties.ShardDefinition def : shardManager.getDefinitions()) {
            RedisShardManager.PingResult ping = shardManager.ping(def.getId());
            if (ping.up()) {
                upCount++;
            }
            shards.put(def.getId(), new ApiModels.ShardHealth(
                    def.getId(),
                    def.getLabel(),
                    def.getHost(),
                    def.getPort(),
                    ping.up(),
                    activeSnapshot.contains(def.getId()),
                    ping.keyCount(),
                    ping.latencyMs(),
                    ping.error()
            ));
        }
        int total = shards.size();
        String status = upCount == total ? "UP" : (upCount > 0 ? "DEGRADED" : "DOWN");
        return new ApiModels.HealthResponse(status, upCount, total, shards, Instant.now());
    }

    public LabConfig getConfig() {
        synchronized (stateLock) {
            return config;
        }
    }

    public ApiModels.ConfigUpdateResponse updateConfig(LabConfig next) {
        int migrated = 0;
        List<String> notes = new ArrayList<>();
        synchronized (stateLock) {
            LabConfig prev = this.config;
            boolean modeChanged = prev.hashMode() != next.hashMode();
            boolean vnodesChanged = prev.virtualNodesPerNode() != next.virtualNodesPerNode();
            this.config = next;

            if (vnodesChanged) {
                ring.setVirtualNodesPerNode(next.virtualNodesPerNode());
                notes.add("vnodes changed " + prev.virtualNodesPerNode() + " -> " + next.virtualNodesPerNode());
            }
            if (modeChanged) {
                notes.add("hashMode changed " + prev.hashMode() + " -> " + next.hashMode());
            }
            if (vnodesChanged || modeChanged) {
                List<MigrationEvent> events = rebalanceAllPhysicalKeys(
                        modeChanged ? "MODE_CHANGE" : "VNODE_RESIZE",
                        modeChanged ? "Hash mode switched to " + next.hashMode() : "VNodes resized to " + next.virtualNodesPerNode()
                );
                migrated = events.size();
                if (migrated > 0) {
                    notes.add("physically relocated " + migrated + " keys");
                }
            }
            if (prev.hotKeySaltingEnabled() != next.hotKeySaltingEnabled()) {
                notes.add("hot-key salting " + (next.hotKeySaltingEnabled() ? "enabled" : "disabled"));
            }
        }
        String note = notes.isEmpty() ? "Configuration unchanged" : String.join("; ", notes);
        recordCommand("CONFIG", "-", "-", note, 0.0);
        return new ApiModels.ConfigUpdateResponse(next, migrated, note);
    }

    public ApiModels.PutKeyResponse putKey(ApiModels.PutKeyRequest request) {
        long start = System.nanoTime();
        String key = request.key().trim();
        String value = request.value();
        LabConfig cfg;
        ConsistentHashRing activeRing;
        synchronized (stateLock) {
            cfg = this.config;
            activeRing = ring.copyWith(ring.getActiveNodes(), cfg.virtualNodesPerNode());
        }

        RingLookupTrace primaryTrace;
        int written;
        if (cfg.hotKeySaltingEnabled()) {
            int buckets = cfg.saltBuckets();
            int displayBucket = Math.floorMod(saltCursor.getAndIncrement(), buckets);
            RingLookupTrace chosen = null;
            List<String> bucketSummary = new ArrayList<>();
            for (int b = 0; b < buckets; b++) {
                String saltedKey = saltedKey(key, b);
                RingLookupTrace trace = activeRing.traceLookup(key, saltedKey, b, cfg.hashMode(), true, value, 0.0);
                shardManager.set(trace.targetNode(), saltedKey, value);
                putsByShard.computeIfAbsent(trace.targetNode(), ignored -> new AtomicLong()).incrementAndGet();
                bucketSummary.add("#" + b + "->" + trace.targetNode());
                if (b == displayBucket) {
                    chosen = trace;
                }
            }
            written = buckets;
            double ms = elapsedMs(start);
            List<String> steps = new ArrayList<>(chosen.steps());
            steps.add("Replicated across " + buckets + " salt buckets: " + String.join(", ", bucketSummary));
            primaryTrace = copyTraceWith(chosen, true, value, ms, steps);
        } else {
            RingLookupTrace raw = activeRing.traceLookup(key, key, null, cfg.hashMode(), true, value, 0.0);
            shardManager.set(raw.targetNode(), key, value);
            putsByShard.computeIfAbsent(raw.targetNode(), ignored -> new AtomicLong()).incrementAndGet();
            written = 1;
            primaryTrace = copyTraceWith(raw, true, value, elapsedMs(start), raw.steps());
        }

        totalPuts.incrementAndGet();
        lastLookupTrace = primaryTrace;
        recordLookupLatency(start);
        recordCommand(
                "PUT",
                key,
                primaryTrace.targetNode(),
                written > 1 ? "salted x" + written + " buckets" : "stored on " + primaryTrace.targetNode(),
                primaryTrace.latencyMs()
        );
        return new ApiModels.PutKeyResponse(true, written, primaryTrace);
    }

    public ApiModels.GetKeyResponse getKey(String key) {
        long start = System.nanoTime();
        LabConfig cfg;
        ConsistentHashRing activeRing;
        synchronized (stateLock) {
            cfg = this.config;
            activeRing = ring.copyWith(ring.getActiveNodes(), cfg.virtualNodesPerNode());
        }

        String effectiveKey = key;
        Integer bucket = null;
        if (cfg.hotKeySaltingEnabled()) {
            bucket = Math.floorMod(saltCursor.getAndIncrement(), cfg.saltBuckets());
            effectiveKey = saltedKey(key, bucket);
        }

        RingLookupTrace raw = activeRing.traceLookup(key, effectiveKey, bucket, cfg.hashMode(), false, null, 0.0);
        String val = shardManager.get(raw.targetNode(), effectiveKey);
        List<String> steps = new ArrayList<>(raw.steps());

        if (val == null && bucket != null) {
            // Fallback for keys seeded before salting was toggled on.
            RingLookupTrace fallbackRaw = activeRing.traceLookup(key, key, null, cfg.hashMode(), false, null, 0.0);
            String plainVal = shardManager.get(fallbackRaw.targetNode(), key);
            if (plainVal != null) {
                steps.add("Salted replica not found; fell back to unsalted key on " + fallbackRaw.targetNode());
                raw = fallbackRaw;
                val = plainVal;
            }
        }

        boolean found = val != null;
        double ms = elapsedMs(start);
        steps.add(found ? "Redis GET HIT on " + raw.targetNode() : "Redis GET MISS on " + raw.targetNode());

        RingLookupTrace trace = copyTraceWith(raw, found, val, ms, steps);
        totalGets.incrementAndGet();
        if (found) {
            getHits.incrementAndGet();
            hitsByShard.computeIfAbsent(trace.targetNode(), ignored -> new AtomicLong()).incrementAndGet();
        } else {
            getMisses.incrementAndGet();
        }
        lastLookupTrace = trace;
        recordLookupLatency(start);
        recordCommand("GET", key, trace.targetNode(), found ? "HIT" : "MISS", ms);
        return new ApiModels.GetKeyResponse(found, trace);
    }

    public NodeActionResult joinNode(String nodeId) {
        long start = System.nanoTime();
        validateKnownNode(nodeId);

        synchronized (stateLock) {
            if (ring.isActive(nodeId)) {
                throw new IllegalStateException("Node '" + nodeId + "' is already active on the ring");
            }
            RedisShardManager.PingResult ping = shardManager.ping(nodeId);
            if (!ping.up()) {
                throw new IllegalStateException("Node '" + nodeId + "' Redis container is unreachable: " + ping.error());
            }

            List<String> nodesBefore = ring.getActiveNodes();
            Map<String, KeyLocation> beforeMap = captureAllPhysicalKeys(nodesBefore);
            int totalBefore = beforeMap.size();
            int moduloWouldMove = countModuloChanges(beforeMap.keySet(), nodesBefore, appendNode(nodesBefore, nodeId));

            ring.addNode(nodeId);
            List<MigrationEvent> events = migrateFromSnapshot(beforeMap, "JOIN", "Node " + nodeId + " joined the ring");
            totalNodeJoins.incrementAndGet();

            int afterCount = countTotalKeys(ring.getActiveNodes());
            double movePct = pct(events.size(), totalBefore);
            double moduloPct = pct(moduloWouldMove, totalBefore);
            double theoretical = pct(1, ring.size());
            double ms = elapsedMs(start);

            String note = String.format(
                    "Joined %s: moved %d/%d keys (%.1f%%). Modulo hash %% N would move %.1f%%.",
                    nodeId, events.size(), totalBefore, movePct, moduloPct
            );
            recordCommand("JOIN", nodeId, nodeId, note, ms);
            return new NodeActionResult(
                    nodeId,
                    "JOIN",
                    ring.getActiveNodes(),
                    totalBefore,
                    afterCount,
                    events.size(),
                    movePct,
                    moduloPct,
                    theoretical,
                    ms,
                    events,
                    note
            );
        }
    }

    public NodeActionResult leaveNode(String nodeId) {
        long start = System.nanoTime();
        validateKnownNode(nodeId);

        synchronized (stateLock) {
            if (!ring.isActive(nodeId)) {
                throw new IllegalStateException("Node '" + nodeId + "' is not currently active on the ring");
            }
            if (ring.size() <= 1) {
                throw new IllegalStateException("Cannot remove the last active node from the ring (minimum 1 shard required)");
            }

            List<String> nodesBefore = ring.getActiveNodes();
            Map<String, KeyLocation> beforeMap = captureAllPhysicalKeys(nodesBefore);
            int totalBefore = beforeMap.size();
            List<String> nodesAfter = new ArrayList<>(nodesBefore);
            nodesAfter.remove(nodeId);
            int moduloWouldMove = countModuloChanges(beforeMap.keySet(), nodesBefore, nodesAfter);

            ring.removeNode(nodeId);
            List<MigrationEvent> events = migrateFromSnapshot(beforeMap, "LEAVE", "Node " + nodeId + " left the ring");
            totalNodeLeaves.incrementAndGet();

            int afterCount = countTotalKeys(ring.getActiveNodes());
            double movePct = pct(events.size(), totalBefore);
            double moduloPct = pct(moduloWouldMove, totalBefore);
            double theoretical = pct(1, nodesBefore.size());
            double ms = elapsedMs(start);

            String note = String.format(
                    "Removed %s: moved %d/%d keys (%.1f%%) to successors. Modulo hash %% N would move %.1f%%.",
                    nodeId, events.size(), totalBefore, movePct, moduloPct
            );
            recordCommand("LEAVE", nodeId, "-", note, ms);
            return new NodeActionResult(
                    nodeId,
                    "LEAVE",
                    ring.getActiveNodes(),
                    totalBefore,
                    afterCount,
                    events.size(),
                    movePct,
                    moduloPct,
                    theoretical,
                    ms,
                    events,
                    note
            );
        }
    }

    public ApiModels.RingStateResponse getRingState() {
        LabConfig cfg;
        List<String> activeNodes;
        List<VirtualNode> vnodes;
        ConsistentHashRing snapshotRing;
        synchronized (stateLock) {
            cfg = this.config;
            activeNodes = ring.getActiveNodes();
            vnodes = ring.getVirtualNodes();
            snapshotRing = ring.copyWith(activeNodes, cfg.virtualNodesPerNode());
        }

        List<String> inactiveNodes = new ArrayList<>();
        List<ApiModels.ShardSummary> shardSummaries = new ArrayList<>();
        Map<String, Long> activeCounts = new LinkedHashMap<>();
        List<ApiModels.SampleKeyPosition> samplePositions = new ArrayList<>();
        long totalKeys = 0;

        for (ShardProperties.ShardDefinition def : shardManager.getDefinitions()) {
            boolean isActive = activeNodes.contains(def.getId());
            if (!isActive) {
                inactiveNodes.add(def.getId());
            }
            RedisShardManager.PingResult ping = shardManager.ping(def.getId());
            long count = ping.up() ? ping.keyCount() : 0L;
            List<String> samples = ping.up() ? shardManager.scanAllKeys(def.getId(), 18) : List.of();
            if (isActive) {
                activeCounts.put(def.getId(), count);
                totalKeys += count;
            }
            int vnCount = isActive ? cfg.virtualNodesPerNode() : 0;
            shardSummaries.add(new ApiModels.ShardSummary(
                    def.getId(),
                    def.getLabel(),
                    def.getHost(),
                    def.getPort(),
                    def.getColor(),
                    ping.up(),
                    isActive,
                    vnCount,
                    count,
                    0.0,
                    samples
            ));
            if (isActive && samplePositions.size() < 48) {
                for (String key : samples) {
                    if (samplePositions.size() >= 48) {
                        break;
                    }
                    RingLookupTrace t = snapshotRing.traceLookup(key, key, null, cfg.hashMode(), true, null, 0.0);
                    samplePositions.add(new ApiModels.SampleKeyPosition(
                            key, t.hashValue(), t.angleDegrees(), def.getId(), t.virtualNodeLabel()
                    ));
                }
            }
        }

        long shareDenom = Math.max(1L, totalKeys);
        List<ApiModels.ShardSummary> enriched = new ArrayList<>();
        for (ApiModels.ShardSummary s : shardSummaries) {
            double share = s.active() && totalKeys > 0 ? round2((s.keyCount() * 100.0) / shareDenom) : 0.0;
            enriched.add(new ApiModels.ShardSummary(
                    s.id(), s.label(), s.host(), s.port(), s.color(),
                    s.up(), s.active(), s.virtualNodeCount(), s.keyCount(), share, s.sampleKeys()
            ));
        }

        DistributionStats stats = computeStats(activeCounts);
        return new ApiModels.RingStateResponse(
                cfg,
                HashFunction.RING_SIZE,
                activeNodes,
                inactiveNodes,
                enriched,
                vnodes,
                totalKeys,
                stats.mean(),
                stats.stdDev(),
                stats.skewRatio(),
                stats.cvPercent(),
                samplePositions,
                lastLookupTrace,
                Instant.now()
        );
    }

    public ApiModels.SeedKeysResponse seedKeys(ApiModels.SeedKeysRequest req) {
        long start = System.nanoTime();
        int count = (req != null && req.count() != null) ? req.count() : 120;
        String prefix = (req != null && req.prefix() != null && !req.prefix().isBlank()) ? req.prefix().trim() : "user";

        Map<String, Long> distribution = new LinkedHashMap<>();
        int stored = 0;
        synchronized (stateLock) {
            for (String nodeId : ring.getActiveNodes()) {
                distribution.put(nodeId, 0L);
            }
            for (int i = 1; i <= count; i++) {
                String key = prefix + ":" + i;
                String val = "payload-" + prefix + "-" + i;
                String target = ring.resolveTargetNode(key, config.hashMode());
                shardManager.set(target, key, val);
                distribution.merge(target, 1L, Long::sum);
                putsByShard.computeIfAbsent(target, ignored -> new AtomicLong()).incrementAndGet();
                stored++;
            }
        }
        totalKeysSeeded.addAndGet(stored);
        DistributionStats stats = computeStats(distribution);
        double ms = elapsedMs(start);
        recordCommand("SEED", prefix + ":1.." + count, "all", "Seeded " + stored + " keys across ring", ms);
        return new ApiModels.SeedKeysResponse(count, stored, prefix, distribution, ms, stats.stdDev(), stats.skewRatio());
    }

    public ApiModels.CompareRebalanceResponse compareRebalance(ApiModels.CompareRebalanceRequest req) {
        int keyCount = (req != null && req.keyCount() != null) ? req.keyCount() : 1000;
        int vnodes = (req != null && req.vnodes() != null) ? req.vnodes() : getConfig().virtualNodesPerNode();

        List<String> three = List.of("shard-1", "shard-2", "shard-3");
        List<String> four = List.of("shard-1", "shard-2", "shard-3", "shard-4");

        ConsistentHashRing ch3 = new ConsistentHashRing(vnodes);
        three.forEach(ch3::addNode);
        ConsistentHashRing ch4 = new ConsistentHashRing(vnodes);
        four.forEach(ch4::addNode);

        List<String> keys = new ArrayList<>(keyCount);
        for (int i = 1; i <= keyCount; i++) {
            keys.add("item:" + i);
        }

        Map<String, Long> beforeDist = emptyDist(three);
        Map<String, Long> afterAddCh = emptyDist(four);
        Map<String, Long> afterAddMod = emptyDist(four);

        int addChMoved = 0;
        int addModMoved = 0;
        int remChMoved = 0;
        int remModMoved = 0;

        for (String key : keys) {
            long h = HashFunction.hash32(key);
            String c3 = ch3.resolveTargetNode(key, HashMode.CONSISTENT_HASH);
            String c4 = ch4.resolveTargetNode(key, HashMode.CONSISTENT_HASH);
            String m3 = three.get((int) (h % three.size()));
            String m4 = four.get((int) (h % four.size()));

            beforeDist.merge(c3, 1L, Long::sum);
            afterAddCh.merge(c4, 1L, Long::sum);
            afterAddMod.merge(m4, 1L, Long::sum);

            if (!c3.equals(c4)) {
                addChMoved++;
                remChMoved++;
            }
            if (!m3.equals(m4)) {
                addModMoved++;
                remModMoved++;
            }
        }

        double addChPct = pct(addChMoved, keyCount);
        double addModPct = pct(addModMoved, keyCount);
        double remChPct = pct(remChMoved, keyCount);
        double remModPct = pct(remModMoved, keyCount);

        ApiModels.RebalanceScenario addScenario = new ApiModels.RebalanceScenario(
                "Scale Out (+1 shard)",
                "3 -> 4 shards",
                keyCount,
                addChMoved,
                addChPct,
                addModMoved,
                addModPct,
                25.0,
                round2(addModPct - addChPct)
        );
        ApiModels.RebalanceScenario removeScenario = new ApiModels.RebalanceScenario(
                "Scale In (-1 shard)",
                "4 -> 3 shards",
                keyCount,
                remChMoved,
                remChPct,
                remModMoved,
                remModPct,
                25.0,
                round2(remModPct - remChPct)
        );

        String summary = String.format(
                "Scaling 3 -> 4 shards across %d keys (%d vnodes/node): Consistent Hashing moves %.1f%% vs Modulo %.1f%% (saves %.1f percentage points of cache churn).",
                keyCount, vnodes, addChPct, addModPct, addModPct - addChPct
        );
        return new ApiModels.CompareRebalanceResponse(
                keyCount, vnodes, false, addScenario, removeScenario,
                beforeDist, afterAddCh, afterAddMod, summary
        );
    }

    public ApiModels.VNodeSweepResponse vnodeSweep(ApiModels.VNodeSweepRequest req) {
        int keyCount = (req != null && req.keyCount() != null) ? req.keyCount() : 1000;
        List<String> nodes;
        synchronized (stateLock) {
            nodes = ring.getActiveNodes();
        }
        if (nodes.isEmpty()) {
            nodes = List.of("shard-1", "shard-2", "shard-3");
        }

        List<String> keys = new ArrayList<>(keyCount);
        for (int i = 1; i <= keyCount; i++) {
            keys.add("session:" + i);
        }

        List<ApiModels.VNodeSweepPoint> points = new ArrayList<>();
        for (int v : VNODE_SWEEP_STEPS) {
            ConsistentHashRing sim = new ConsistentHashRing(v);
            nodes.forEach(sim::addNode);
            Map<String, Long> dist = emptyDist(nodes);
            for (String key : keys) {
                dist.merge(sim.resolveTargetNode(key, HashMode.CONSISTENT_HASH), 1L, Long::sum);
            }
            DistributionStats stats = computeStats(dist);
            points.add(new ApiModels.VNodeSweepPoint(
                    v,
                    v * nodes.size(),
                    stats.mean(),
                    stats.stdDev(),
                    stats.cvPercent(),
                    stats.min(),
                    stats.max(),
                    stats.skewRatio(),
                    dist
            ));
        }

        ApiModels.VNodeSweepPoint first = points.get(0);
        ApiModels.VNodeSweepPoint last = points.get(points.size() - 1);
        String summary = String.format(
                "Increasing vnodes from %d to %d across %d shards reduced skew ratio from %.2fx to %.2fx (StdDev %.1f -> %.1f keys).",
                first.vnodesPerNode(), last.vnodesPerNode(), nodes.size(),
                first.skewRatio(), last.skewRatio(), first.stdDev(), last.stdDev()
        );
        return new ApiModels.VNodeSweepResponse(keyCount, nodes.size(), nodes, points, summary);
    }

    public ApiModels.HotKeyDemoResponse hotKeyDemo(ApiModels.HotKeyDemoRequest req) {
        String key = (req != null && req.key() != null && !req.key().isBlank()) ? req.key().trim() : "celebrity:profile";
        int totalRequests = (req != null && req.requests() != null) ? req.requests() : 200;
        int buckets = (req != null && req.saltBuckets() != null) ? req.saltBuckets() : getConfig().saltBuckets();

        ConsistentHashRing activeRing;
        List<String> nodes;
        synchronized (stateLock) {
            nodes = ring.getActiveNodes();
            activeRing = ring.copyWith(nodes, config.virtualNodesPerNode());
        }

        Map<String, Long> unsalted = emptyDist(nodes);
        Map<String, Long> salted = emptyDist(nodes);

        String singleTarget = activeRing.resolveTargetNode(key, HashMode.CONSISTENT_HASH);
        unsalted.put(singleTarget, (long) totalRequests);

        for (int i = 0; i < totalRequests; i++) {
            int b = i % buckets;
            String sk = saltedKey(key, b);
            String target = activeRing.resolveTargetNode(sk, HashMode.CONSISTENT_HASH);
            salted.merge(target, 1L, Long::sum);
        }

        long peakSalted = salted.values().stream().mapToLong(Long::longValue).max().orElse(totalRequests);
        double unsaltedPeakPct = 100.0;
        double saltedPeakPct = pct((int) peakSalted, totalRequests);
        double reduction = peakSalted > 0 ? round2((double) totalRequests / peakSalted) : 1.0;

        return new ApiModels.HotKeyDemoResponse(
                key, totalRequests, buckets, unsalted, salted,
                singleTarget, unsaltedPeakPct, saltedPeakPct, reduction
        );
    }

    public ApiModels.FlushResponse flushAllKeys() {
        long start = System.nanoTime();
        long deleted = 0;
        int flushed = 0;
        for (ShardProperties.ShardDefinition def : shardManager.getDefinitions()) {
            try {
                deleted += shardManager.flushShard(def.getId());
                flushed++;
            } catch (Exception ignored) {
                // Skip unreachable shard during flush.
            }
        }
        totalFlushes.incrementAndGet();
        double ms = elapsedMs(start);
        recordCommand("FLUSH", "*", "all", "Flushed " + deleted + " keys across " + flushed + " shards", ms);
        return new ApiModels.FlushResponse(flushed, deleted, ms);
    }

    public ApiModels.MetricsResponse getMetrics() {
        Map<String, Long> hits = new LinkedHashMap<>();
        Map<String, Long> puts = new LinkedHashMap<>();
        for (ShardProperties.ShardDefinition def : shardManager.getDefinitions()) {
            hits.put(def.getId(), hitsByShard.getOrDefault(def.getId(), new AtomicLong()).get());
            puts.put(def.getId(), putsByShard.getOrDefault(def.getId(), new AtomicLong()).get());
        }
        long count = totalLookupCount.get();
        double avgMs = count > 0 ? round2((totalLookupNanos.get() / 1_000_000.0) / count) : 0.0;
        List<MigrationEvent> migrationsCopy;
        List<ApiModels.CommandLogEntry> commandsCopy;
        synchronized (this) {
            migrationsCopy = new ArrayList<>(recentMigrations);
            commandsCopy = new ArrayList<>(recentCommands);
        }
        return new ApiModels.MetricsResponse(
                totalGets.get(),
                getHits.get(),
                getMisses.get(),
                totalPuts.get(),
                totalKeysSeeded.get(),
                totalMigrations.get(),
                totalNodeJoins.get(),
                totalNodeLeaves.get(),
                totalFlushes.get(),
                avgMs,
                hits,
                puts,
                migrationsCopy,
                commandsCopy,
                Instant.now()
        );
    }

    public ApiModels.MetricsResponse resetMetrics() {
        totalGets.set(0);
        getHits.set(0);
        getMisses.set(0);
        totalPuts.set(0);
        totalKeysSeeded.set(0);
        totalMigrations.set(0);
        totalNodeJoins.set(0);
        totalNodeLeaves.set(0);
        totalFlushes.set(0);
        totalLookupNanos.set(0);
        totalLookupCount.set(0);
        hitsByShard.values().forEach(a -> a.set(0));
        putsByShard.values().forEach(a -> a.set(0));
        synchronized (this) {
            recentMigrations.clear();
            recentCommands.clear();
        }
        lastLookupTrace = null;
        return getMetrics();
    }

    // --- internal helpers ---

    private record KeyLocation(String key, String shardId, String value) {
    }

    private record DistributionStats(double mean, double stdDev, double cvPercent, long min, long max, double skewRatio) {
    }

    private Map<String, KeyLocation> captureAllPhysicalKeys(List<String> nodes) {
        Map<String, KeyLocation> snapshot = new LinkedHashMap<>();
        for (String shardId : nodes) {
            for (String key : shardManager.scanAllKeys(shardId, 10000)) {
                String value = shardManager.get(shardId, key);
                if (value != null) {
                    snapshot.put(key, new KeyLocation(key, shardId, value));
                }
            }
        }
        return snapshot;
    }

    private List<MigrationEvent> rebalanceAllPhysicalKeys(String action, String reason) {
        Map<String, KeyLocation> snapshot = captureAllPhysicalKeys(ring.getActiveNodes());
        return migrateFromSnapshot(snapshot, action, reason);
    }

    private List<MigrationEvent> migrateFromSnapshot(Map<String, KeyLocation> snapshot, String action, String reason) {
        List<MigrationEvent> events = new ArrayList<>();
        Instant now = Instant.now();
        for (KeyLocation loc : snapshot.values()) {
            String target = ring.resolveTargetNode(loc.key(), config.hashMode());
            if (!target.equals(loc.shardId())) {
                shardManager.set(target, loc.key(), loc.value());
                shardManager.delete(loc.shardId(), loc.key());
                MigrationEvent event = new MigrationEvent(
                        now, action, loc.key(), loc.shardId(), target,
                        HashFunction.hash32(loc.key()), reason
                );
                events.add(event);
            }
        }
        if (!events.isEmpty()) {
            totalMigrations.addAndGet(events.size());
            synchronized (this) {
                for (MigrationEvent ev : events) {
                    recentMigrations.addFirst(ev);
                    while (recentMigrations.size() > MAX_RECENT_MIGRATIONS) {
                        recentMigrations.removeLast();
                    }
                }
            }
        }
        return events;
    }

    private int countTotalKeys(List<String> nodes) {
        long sum = 0;
        for (String nodeId : nodes) {
            sum += shardManager.keyCount(nodeId);
        }
        return (int) sum;
    }

    private int countModuloChanges(Iterable<String> keys, List<String> beforeNodes, List<String> afterNodes) {
        List<String> before = new ArrayList<>(beforeNodes);
        List<String> after = new ArrayList<>(afterNodes);
        Collections.sort(before);
        Collections.sort(after);
        int changed = 0;
        for (String key : keys) {
            long h = HashFunction.hash32(key);
            String b = before.get((int) (h % before.size()));
            String a = after.get((int) (h % after.size()));
            if (!b.equals(a)) {
                changed++;
            }
        }
        return changed;
    }

    private List<String> appendNode(List<String> nodes, String extra) {
        List<String> out = new ArrayList<>(nodes);
        out.add(extra);
        return out;
    }

    private void validateKnownNode(String nodeId) {
        if (!shardManager.exists(nodeId)) {
            throw new NoSuchElementException("Unknown shard node: " + nodeId);
        }
    }

    private void recordLookupLatency(long startNano) {
        totalLookupNanos.addAndGet(System.nanoTime() - startNano);
        totalLookupCount.incrementAndGet();
    }

    private synchronized void recordCommand(String type, String key, String targetShard, String detail, double latencyMs) {
        recentCommands.addFirst(new ApiModels.CommandLogEntry(Instant.now(), type, key, targetShard, detail, latencyMs));
        while (recentCommands.size() > MAX_RECENT_COMMANDS) {
            recentCommands.removeLast();
        }
    }

    private static String saltedKey(String key, int bucket) {
        return key + "#salt_" + bucket;
    }

    private static Map<String, Long> emptyDist(List<String> nodes) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (String n : nodes) {
            m.put(n, 0L);
        }
        return m;
    }

    private static DistributionStats computeStats(Map<String, Long> counts) {
        if (counts.isEmpty()) {
            return new DistributionStats(0, 0, 0, 0, 0, 0);
        }
        long sum = 0;
        long min = Long.MAX_VALUE;
        long max = Long.MIN_VALUE;
        for (long c : counts.values()) {
            sum += c;
            min = Math.min(min, c);
            max = Math.max(max, c);
        }
        double mean = sum / (double) counts.size();
        double sq = 0;
        for (long c : counts.values()) {
            double d = c - mean;
            sq += d * d;
        }
        double stdDev = Math.sqrt(sq / counts.size());
        double cv = mean > 0 ? (stdDev / mean) * 100.0 : 0.0;
        double skew = min > 0 ? (double) max / min : (max > 0 ? max : 1.0);
        return new DistributionStats(round2(mean), round2(stdDev), round2(cv), min, max, round2(skew));
    }

    private static RingLookupTrace copyTraceWith(RingLookupTrace base, boolean found, String value, double ms, List<String> steps) {
        return new RingLookupTrace(
                base.key(), base.effectiveKey(), base.saltBucket(), base.salted(),
                base.hashValue(), base.angleDegrees(), base.hashMode(),
                base.targetNode(), base.virtualNodeLabel(), base.virtualNodeHash(), base.virtualNodeAngle(),
                base.clockwiseWalk(), base.wrappedAround(), found, value, ms, steps
        );
    }

    private static double elapsedMs(long startNano) {
        return round2((System.nanoTime() - startNano) / 1_000_000.0);
    }

    private static double pct(int part, int total) {
        return total > 0 ? round2((part * 100.0) / total) : 0.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
