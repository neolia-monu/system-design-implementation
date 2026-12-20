package com.systemdesign.consistenthashing.core;

import com.systemdesign.consistenthashing.model.HashMode;
import com.systemdesign.consistenthashing.model.RingLookupTrace;
import com.systemdesign.consistenthashing.model.VirtualNode;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Set;
import java.util.TreeMap;

/**
 * Thread-safe consistent hash ring backed by a TreeMap over [0, 2^32 - 1].
 * Also supports modulo routing (hash(k) % N) for side-by-side rebalance experiments.
 */
public class ConsistentHashRing {

    private final TreeMap<Long, VirtualNode> ring = new TreeMap<>();
    private final Set<String> activeNodes = new LinkedHashSet<>();
    private int virtualNodesPerNode;

    public ConsistentHashRing(int virtualNodesPerNode) {
        if (virtualNodesPerNode < 1 || virtualNodesPerNode > 200) {
            throw new IllegalArgumentException("virtualNodesPerNode must be between 1 and 200");
        }
        this.virtualNodesPerNode = virtualNodesPerNode;
    }

    public synchronized void addNode(String nodeId) {
        if (nodeId == null || nodeId.isBlank()) {
            throw new IllegalArgumentException("nodeId must not be blank");
        }
        if (activeNodes.contains(nodeId)) {
            return;
        }
        activeNodes.add(nodeId);
        insertVirtualNodes(nodeId);
    }

    public synchronized boolean removeNode(String nodeId) {
        if (!activeNodes.remove(nodeId)) {
            return false;
        }
        ring.entrySet().removeIf(entry -> entry.getValue().nodeId().equals(nodeId));
        return true;
    }

    public synchronized void setVirtualNodesPerNode(int count) {
        if (count < 1 || count > 200) {
            throw new IllegalArgumentException("virtualNodesPerNode must be between 1 and 200");
        }
        if (this.virtualNodesPerNode == count) {
            return;
        }
        this.virtualNodesPerNode = count;
        ring.clear();
        for (String nodeId : activeNodes) {
            insertVirtualNodes(nodeId);
        }
    }

    public synchronized int getVirtualNodesPerNode() {
        return virtualNodesPerNode;
    }

    public synchronized List<String> getActiveNodes() {
        return new ArrayList<>(activeNodes);
    }

    public synchronized List<VirtualNode> getVirtualNodes() {
        return new ArrayList<>(ring.values());
    }

    public synchronized int size() {
        return activeNodes.size();
    }

    public synchronized boolean isActive(String nodeId) {
        return activeNodes.contains(nodeId);
    }

    public synchronized String resolveTargetNode(String effectiveKey, HashMode mode) {
        if (activeNodes.isEmpty()) {
            throw new IllegalStateException("No active nodes on the ring");
        }
        long h = HashFunction.hash32(effectiveKey);
        if (mode == HashMode.MODULO_HASH) {
            List<String> sorted = sortedNodes();
            int idx = (int) (h % sorted.size());
            return sorted.get(idx);
        }
        Map.Entry<Long, VirtualNode> ceiling = ring.ceilingEntry(h);
        VirtualNode target = (ceiling != null) ? ceiling.getValue() : ring.firstEntry().getValue();
        return target.nodeId();
    }

    public synchronized RingLookupTrace traceLookup(
            String originalKey,
            String effectiveKey,
            Integer saltBucket,
            HashMode mode,
            boolean found,
            String value,
            double latencyMs
    ) {
        if (activeNodes.isEmpty()) {
            throw new IllegalStateException("No active nodes on the ring");
        }
        boolean salted = saltBucket != null;
        long h = HashFunction.hash32(effectiveKey);
        double keyAngle = HashFunction.toAngleDegrees(h);
        List<String> steps = new ArrayList<>();
        steps.add(String.format("Hash('%s') = %d (%.2f°)", effectiveKey, h, keyAngle));

        if (salted) {
            steps.add(0, String.format("Hot-key salting active: '%s' mapped to bucket #%d -> '%s'", originalKey, saltBucket, effectiveKey));
        }

        if (mode == HashMode.MODULO_HASH) {
            List<String> sorted = sortedNodes();
            int idx = (int) (h % sorted.size());
            String node = sorted.get(idx);
            steps.add(String.format("Modulo mode: %d %% %d = %d -> %s", h, sorted.size(), idx, node));
            steps.add("Note: Modulo ignores virtual nodes; adding or removing a node reshuffles ~(N-1)/N keys.");
            return new RingLookupTrace(
                    originalKey,
                    effectiveKey,
                    saltBucket,
                    salted,
                    h,
                    keyAngle,
                    mode,
                    node,
                    null,
                    null,
                    null,
                    0.0,
                    false,
                    found,
                    value,
                    latencyMs,
                    steps
            );
        }

        Map.Entry<Long, VirtualNode> ceiling = ring.ceilingEntry(h);
        boolean wrapped = ceiling == null;
        VirtualNode vnode = wrapped ? ring.firstEntry().getValue() : ceiling.getValue();
        double walk = HashFunction.clockwiseDistanceDegrees(keyAngle, vnode.angleDegrees());

        if (wrapped) {
            steps.add(String.format("No vnode >= %d; wrapped clockwise past 360° to first vnode %s at %d (%.2f°)",
                    h, vnode.label(), vnode.hashValue(), vnode.angleDegrees()));
        } else {
            steps.add(String.format("Clockwise ceiling entry: %s at %d (%.2f°), arc = %.2f°",
                    vnode.label(), vnode.hashValue(), vnode.angleDegrees(), walk));
        }
        steps.add(String.format("Routed to physical shard %s", vnode.nodeId()));

        return new RingLookupTrace(
                originalKey,
                effectiveKey,
                saltBucket,
                salted,
                h,
                keyAngle,
                mode,
                vnode.nodeId(),
                vnode.label(),
                vnode.hashValue(),
                vnode.angleDegrees(),
                walk,
                wrapped,
                found,
                value,
                latencyMs,
                steps
        );
    }

    public synchronized ConsistentHashRing copyWith(Collection<String> nodes, int vnodes) {
        ConsistentHashRing clone = new ConsistentHashRing(vnodes);
        for (String node : nodes) {
            clone.addNode(node);
        }
        return clone;
    }

    public synchronized NavigableMap<Long, VirtualNode> snapshotMap() {
        return Collections.unmodifiableNavigableMap(new TreeMap<>(ring));
    }

    private List<String> sortedNodes() {
        List<String> list = new ArrayList<>(activeNodes);
        Collections.sort(list);
        return list;
    }

    private void insertVirtualNodes(String nodeId) {
        for (int i = 0; i < virtualNodesPerNode; i++) {
            String label = nodeId + "#vn" + i;
            long pos = HashFunction.hash32(label);
            int attempt = 0;
            while (ring.containsKey(pos)) {
                attempt++;
                pos = HashFunction.hash32(label + ":" + attempt);
            }
            double angle = HashFunction.toAngleDegrees(pos);
            ring.put(pos, new VirtualNode(nodeId, i, label, pos, angle));
        }
    }
}
