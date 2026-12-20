package com.systemdesign.locking.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "protected_resources")
public class ProtectedResource {

    @Id
    @Column(name = "resource_key", length = 128, nullable = false)
    private String resourceKey;

    @Column(name = "value", columnDefinition = "TEXT", nullable = false)
    private String value;

    @Column(name = "last_owner", length = 64, nullable = false)
    private String lastOwner;

    @Column(name = "last_fencing_token", nullable = false)
    private long lastFencingToken;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ProtectedResource() {
    }

    public ProtectedResource(String resourceKey, String value, String lastOwner, long lastFencingToken, Instant updatedAt) {
        this.resourceKey = resourceKey;
        this.value = value;
        this.lastOwner = lastOwner;
        this.lastFencingToken = lastFencingToken;
        this.updatedAt = updatedAt;
    }

    public String getResourceKey() {
        return resourceKey;
    }

    public void setResourceKey(String resourceKey) {
        this.resourceKey = resourceKey;
    }

    public String getValue() {
        return value;
    }

    public void setValue(String value) {
        this.value = value;
    }

    public String getLastOwner() {
        return lastOwner;
    }

    public void setLastOwner(String lastOwner) {
        this.lastOwner = lastOwner;
    }

    public long getLastFencingToken() {
        return lastFencingToken;
    }

    public void setLastFencingToken(long lastFencingToken) {
        this.lastFencingToken = lastFencingToken;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
