package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.model.LoadBalancingAlgorithm;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoadBalancerSelectorTest {

    private LoadBalancerSelector selector;
    private UpstreamNodeState node1;
    private UpstreamNodeState node2;
    private UpstreamNodeState node3;
    private List<UpstreamNodeState> nodes;

    @BeforeEach
    void setUp() {
        selector = new LoadBalancerSelector();
        node1 = new UpstreamNodeState("node-1", "Node 1", "localhost", 9001, "az-1", 1);
        node2 = new UpstreamNodeState("node-2", "Node 2", "localhost", 9002, "az-2", 2);
        node3 = new UpstreamNodeState("node-3", "Node 3", "localhost", 9003, "az-3", 5);
        node1.setContainerUp(true);
        node2.setContainerUp(true);
        node3.setContainerUp(true);
        nodes = List.of(node1, node2, node3);
    }

    @Test
    void roundRobinCyclesEvenly() {
        Map<String, Integer> counts = new HashMap<>();
        for (int i = 0; i < 9; i++) {
            UpstreamNodeState picked = selector.select(LoadBalancingAlgorithm.ROUND_ROBIN, nodes, "10.0.0.1", Set.of());
            counts.merge(picked.getId(), 1, Integer::sum);
        }
        assertEquals(3, counts.get("node-1"));
        assertEquals(3, counts.get("node-2"));
        assertEquals(3, counts.get("node-3"));
    }

    @Test
    void weightedRoundRobinMatchesConfiguredWeightsSmoothly() {
        // Weights are 1 : 2 : 5 (sum = 8). Over 16 requests expect 2, 4, 10.
        Map<String, Integer> counts = new HashMap<>();
        String prev = null;
        int maxConsecutiveNode3 = 0;
        int streak = 0;

        for (int i = 0; i < 16; i++) {
            UpstreamNodeState picked = selector.select(LoadBalancingAlgorithm.WEIGHTED_ROUND_ROBIN, nodes, "10.0.0.1", Set.of());
            counts.merge(picked.getId(), 1, Integer::sum);
            if ("node-3".equals(picked.getId())) {
                streak = "node-3".equals(prev) ? streak + 1 : 1;
                maxConsecutiveNode3 = Math.max(maxConsecutiveNode3, streak);
            } else {
                streak = 0;
            }
            prev = picked.getId();
        }

        assertEquals(2, counts.get("node-1"));
        assertEquals(4, counts.get("node-2"));
        assertEquals(10, counts.get("node-3"));
        // Smooth WRR must never dump all 10 hits on node-3 consecutively
        assertTrue(maxConsecutiveNode3 < 5, "Expected smooth interleaving, max streak was " + maxConsecutiveNode3);
    }

    @Test
    void leastConnectionsPicksLeastLoadedAndBreaksTiesByLatency() {
        node1.incrementActiveConnections();
        node1.incrementActiveConnections();
        node2.incrementActiveConnections();
        node3.incrementActiveConnections();
        node3.incrementActiveConnections();
        node3.incrementActiveConnections();

        UpstreamNodeState picked = selector.select(LoadBalancingAlgorithm.LEAST_CONNECTIONS, nodes, "10.0.0.1", Set.of());
        assertEquals("node-2", picked.getId());

        // Tie node-1 and node-2 at 1 active connection; give node-1 lower avg latency
        node1.decrementActiveConnections();
        node1.recordRequest(true, 10);
        node2.recordRequest(true, 120);

        UpstreamNodeState tieBroken = selector.select(LoadBalancingAlgorithm.LEAST_CONNECTIONS, nodes, "10.0.0.1", Set.of());
        assertEquals("node-1", tieBroken.getId());
    }

    @Test
    void ipHashIsConsistentPerClientAndSpreadsAcrossClients() {
        String fixedIp = "203.0.113.42";
        UpstreamNodeState first = selector.select(LoadBalancingAlgorithm.IP_HASH, nodes, fixedIp, Set.of());
        for (int i = 0; i < 20; i++) {
            UpstreamNodeState again = selector.select(LoadBalancingAlgorithm.IP_HASH, nodes, fixedIp, Set.of());
            assertEquals(first.getId(), again.getId());
        }

        Set<String> seenNodes = new HashSet<>();
        for (int i = 1; i <= 40; i++) {
            UpstreamNodeState picked = selector.select(LoadBalancingAlgorithm.IP_HASH, nodes, "198.51.100." + i, Set.of());
            seenNodes.add(picked.getId());
        }
        assertEquals(3, seenNodes.size(), "Expected multiple distinct IPs to hit all 3 nodes");
    }

    @Test
    void downAndExcludedNodesAreNeverSelected() {
        node1.setSimulatedDown(true);
        node2.setContainerUp(false);

        for (LoadBalancingAlgorithm algo : LoadBalancingAlgorithm.values()) {
            UpstreamNodeState picked = selector.select(algo, nodes, "10.0.0.99", Set.of());
            assertEquals("node-3", picked.getId());
        }

        // Excluding the only healthy node returns null
        assertNull(selector.select(LoadBalancingAlgorithm.ROUND_ROBIN, nodes, "10.0.0.99", Set.of("node-3")));

        // Mark all down
        node3.setSimulatedDown(true);
        assertNull(selector.select(LoadBalancingAlgorithm.ROUND_ROBIN, nodes, "10.0.0.99", Set.of()));
    }

    @Test
    void excludedSetSupportsFailoverRetrySelection() {
        UpstreamNodeState first = selector.select(LoadBalancingAlgorithm.IP_HASH, nodes, "203.0.113.7", Set.of());
        UpstreamNodeState second = selector.select(LoadBalancingAlgorithm.IP_HASH, nodes, "203.0.113.7", Set.of(first.getId()));
        assertNotEquals(first.getId(), second.getId());
    }

    @Test
    void jackson3JsonMapperWorksForUpstreamPayloads() {
        JsonMapper mapper = JsonMapper.builder().build();
        Map<?, ?> parsed = mapper.readValue("{\"node\":\"node-1\",\"port\":9001}", Map.class);
        assertEquals("node-1", parsed.get("node"));
        assertEquals(9001, parsed.get("port"));
    }
}
