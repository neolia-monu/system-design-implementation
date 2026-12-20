package com.systemdesign.consistenthashing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties(prefix = "lab")
public class ShardProperties {

    private List<ShardDefinition> shards = new ArrayList<>();

    public List<ShardDefinition> getShards() {
        return shards;
    }

    public void setShards(List<ShardDefinition> shards) {
        this.shards = shards;
    }

    public static class ShardDefinition {
        private String id;
        private String label;
        private String host = "localhost";
        private int port;
        private String color = "#38bdf8";
        private boolean activeByDefault = true;

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public String getLabel() {
            return label;
        }

        public void setLabel(String label) {
            this.label = label;
        }

        public String getHost() {
            return host;
        }

        public void setHost(String host) {
            this.host = host;
        }

        public int getPort() {
            return port;
        }

        public void setPort(int port) {
            this.port = port;
        }

        public String getColor() {
            return color;
        }

        public void setColor(String color) {
            this.color = color;
        }

        public boolean isActiveByDefault() {
            return activeByDefault;
        }

        public void setActiveByDefault(boolean activeByDefault) {
            this.activeByDefault = activeByDefault;
        }
    }
}
