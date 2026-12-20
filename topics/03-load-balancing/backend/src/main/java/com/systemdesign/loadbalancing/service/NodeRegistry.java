package com.systemdesign.loadbalancing.service;

import com.systemdesign.loadbalancing.config.UpstreamProperties;
import com.systemdesign.loadbalancing.exception.ResourceNotFoundException;
import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class NodeRegistry {

    private final Map<String, UpstreamNodeState> nodes = new LinkedHashMap<>();

    @Autowired
    public NodeRegistry(UpstreamProperties properties) {
        List<UpstreamProperties.NodeDefinition> defs = properties.getNodes();
        if (defs == null || defs.isEmpty()) {
            addDefaultNode("node-1", "Nginx Node 1", "localhost", 9001, "az-1", 1);
            addDefaultNode("node-2", "Nginx Node 2", "localhost", 9002, "az-2", 2);
            addDefaultNode("node-3", "Nginx Node 3", "localhost", 9003, "az-3", 3);
        } else {
            for (UpstreamProperties.NodeDefinition def : defs) {
                addDefaultNode(def.getId(), def.getName(), def.getHost(), def.getPort(), def.getZone(), def.getWeight());
            }
        }
    }

    /**
     * Constructor for pure unit tests without Spring context.
     */
    public NodeRegistry(List<UpstreamNodeState> initialNodes) {
        for (UpstreamNodeState node : initialNodes) {
            nodes.put(node.getId(), node);
        }
    }

    private void addDefaultNode(String id, String name, String host, int port, String zone, int weight) {
        UpstreamNodeState state = new UpstreamNodeState(id, name, host, port, zone, weight);
        // Optimistically treat container as UP until first active health check executes
        state.setContainerUp(true);
        nodes.put(id, state);
    }

    public List<UpstreamNodeState> getAllNodes() {
        return Collections.unmodifiableList(new ArrayList<>(nodes.values()));
    }

    public List<UpstreamNodeState> getHealthyNodes() {
        return nodes.values().stream()
                .filter(UpstreamNodeState::isHealthy)
                .toList();
    }

    public Optional<UpstreamNodeState> findById(String id) {
        return Optional.ofNullable(nodes.get(id));
    }

    public UpstreamNodeState getRequired(String id) {
        UpstreamNodeState node = nodes.get(id);
        if (node == null) {
            throw new ResourceNotFoundException("Upstream node not found: " + id);
        }
        return node;
    }

    public void resetAllMetrics() {
        for (UpstreamNodeState node : nodes.values()) {
            node.resetMetrics();
        }
    }
}
