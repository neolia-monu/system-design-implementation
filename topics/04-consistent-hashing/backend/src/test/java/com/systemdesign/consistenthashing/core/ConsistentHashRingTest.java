package com.systemdesign.consistenthashing.core;

import com.systemdesign.consistenthashing.model.HashMode;
import com.systemdesign.consistenthashing.model.RingLookupTrace;
import com.systemdesign.consistenthashing.model.VirtualNode;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ConsistentHashRingTest {

    @Test
    void hashFunctionIsDeterministicAndWithinRingBounds() {
        long h1 = HashFunction.hash32("user:1001");
        long h2 = HashFunction.hash32("user:1001");
        assertThat(h1).isEqualTo(h2);
        assertThat(h1).isBetween(0L, HashFunction.MAX_HASH);

        double angle = HashFunction.toAngleDegrees(h1);
        assertThat(angle).isBetween(0.0, 360.0);
        assertThat(HashFunction.clockwiseDistanceDegrees(350.0, 10.0)).isEqualTo(20.0);
    }

    @Test
    void wrapsClockwisePastMaxHashToFirstVirtualNode() {
        ConsistentHashRing ring = new ConsistentHashRing(4);
        ring.addNode("shard-1");
        ring.addNode("shard-2");
        ring.addNode("shard-3");

        long maxVnodeHash = ring.snapshotMap().lastKey();
        VirtualNode firstVnode = ring.snapshotMap().firstEntry().getValue();

        // Find a key whose 32-bit hash lands strictly past the highest vnode position
        String wrapKey = null;
        for (int i = 0; i < 10_000; i++) {
            String candidate = "wrap-test-" + i;
            if (HashFunction.hash32(candidate) > maxVnodeHash) {
                wrapKey = candidate;
                break;
            }
        }
        assertThat(wrapKey).isNotNull();

        RingLookupTrace trace = ring.traceLookup(wrapKey, wrapKey, null, HashMode.CONSISTENT_HASH, false, null, 0.5);
        assertThat(trace.wrappedAround()).isTrue();
        assertThat(trace.targetNode()).isEqualTo(firstVnode.nodeId());
        assertThat(trace.virtualNodeLabel()).isEqualTo(firstVnode.label());
    }

    @Test
    void consistentHashingMovesFarFewerKeysThanModuloOnNodeJoinAndLeave() {
        List<String> three = List.of("shard-1", "shard-2", "shard-3");
        List<String> four = List.of("shard-1", "shard-2", "shard-3", "shard-4");
        int totalKeys = 1000;

        ConsistentHashRing ring3 = new ConsistentHashRing(60);
        three.forEach(ring3::addNode);
        ConsistentHashRing ring4 = ring3.copyWith(four, 60);

        int consistentMovedJoin = 0;
        int moduloMovedJoin = 0;
        for (int i = 0; i < totalKeys; i++) {
            String key = "key:" + i;
            if (!ring3.resolveTargetNode(key, HashMode.CONSISTENT_HASH)
                    .equals(ring4.resolveTargetNode(key, HashMode.CONSISTENT_HASH))) {
                consistentMovedJoin++;
            }
            if (!ring3.resolveTargetNode(key, HashMode.MODULO_HASH)
                    .equals(ring4.resolveTargetNode(key, HashMode.MODULO_HASH))) {
                moduloMovedJoin++;
            }
        }

        // Theoretical movement: ~25% for consistent hashing (1/4), ~75% for modulo
        assertThat(consistentMovedJoin).isLessThan((int) (totalKeys * 0.40));
        assertThat(moduloMovedJoin).isGreaterThan((int) (totalKeys * 0.60));
        assertThat(consistentMovedJoin).isLessThan(moduloMovedJoin);

        // Removing shard-4 returns every key to its exact ring3 owner
        ring4.removeNode("shard-4");
        for (int i = 0; i < totalKeys; i++) {
            String key = "key:" + i;
            assertThat(ring4.resolveTargetNode(key, HashMode.CONSISTENT_HASH))
                    .isEqualTo(ring3.resolveTargetNode(key, HashMode.CONSISTENT_HASH));
        }
    }

    @Test
    void virtualNodesSignificantlyReduceDistributionSkew() {
        int totalKeys = 2000;
        double stdDevLow = computeStdDev(1, totalKeys);
        double stdDevHigh = computeStdDev(100, totalKeys);

        assertThat(stdDevHigh).isLessThan(stdDevLow);
    }

    @Test
    void rejectsEmptyRingLookupAndInvalidVnodeBounds() {
        assertThatThrownBy(() -> new ConsistentHashRing(0)).isInstanceOf(IllegalArgumentException.class);
        ConsistentHashRing empty = new ConsistentHashRing(10);
        assertThatThrownBy(() -> empty.resolveTargetNode("k1", HashMode.CONSISTENT_HASH))
                .isInstanceOf(IllegalStateException.class);
    }

    private double computeStdDev(int vnodes, int totalKeys) {
        ConsistentHashRing ring = new ConsistentHashRing(vnodes);
        List<String> shards = List.of("shard-1", "shard-2", "shard-3", "shard-4");
        shards.forEach(ring::addNode);

        Map<String, Integer> counts = new HashMap<>();
        shards.forEach(s -> counts.put(s, 0));
        for (int i = 0; i < totalKeys; i++) {
            String shard = ring.resolveTargetNode("item:" + i, HashMode.CONSISTENT_HASH);
            counts.merge(shard, 1, Integer::sum);
        }

        double mean = totalKeys / (double) shards.size();
        double variance = counts.values().stream()
                .mapToDouble(c -> Math.pow(c - mean, 2))
                .average()
                .orElse(0.0);
        return Math.sqrt(variance);
    }
}
