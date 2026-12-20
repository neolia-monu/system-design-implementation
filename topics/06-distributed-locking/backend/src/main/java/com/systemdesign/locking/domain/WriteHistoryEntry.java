package com.systemdesign.locking.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "write_history")
public class WriteHistoryEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "resource_key", length = 128, nullable = false)
    private String resourceKey;

    @Column(name = "owner", length = 64, nullable = false)
    private String owner;

    @Column(name = "fencing_token", nullable = false)
    private long fencingToken;

    @Column(name = "attempted_value", columnDefinition = "TEXT", nullable = false)
    private String attemptedValue;

    @Column(name = "previous_token", nullable = false)
    private long previousToken;

    @Column(name = "accepted", nullable = false)
    private boolean accepted;

    @Column(name = "fencing_enabled", nullable = false)
    private boolean fencingEnabled;

    @Column(name = "reason", columnDefinition = "TEXT", nullable = false)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public WriteHistoryEntry() {
    }

    public WriteHistoryEntry(
            String resourceKey,
            String owner,
            long fencingToken,
            String attemptedValue,
            long previousToken,
            boolean accepted,
            boolean fencingEnabled,
            String reason,
            Instant createdAt) {
        this.resourceKey = resourceKey;
        this.owner = owner;
        this.fencingToken = fencingToken;
        this.attemptedValue = attemptedValue;
        this.previousToken = previousToken;
        this.accepted = accepted;
        this.fencingEnabled = fencingEnabled;
        this.reason = reason;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getResourceKey() {
        return resourceKey;
    }

    public String getOwner() {
        return owner;
    }

    public long getFencingToken() {
        return fencingToken;
    }

    public String getAttemptedValue() {
        return attemptedValue;
    }

    public long getPreviousToken() {
        return previousToken;
    }

    public boolean isAccepted() {
        return accepted;
    }

    public boolean isFencingEnabled() {
        return fencingEnabled;
    }

    public String getReason() {
        return reason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
