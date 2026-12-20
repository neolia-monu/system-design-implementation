package com.systemdesign.mq.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "idempotency_keys")
public class IdempotencyKeyEntity {

    @Id
    @Column(name = "idempotency_key", nullable = false, length = 160)
    private String idempotencyKey;

    @Column(name = "order_id", nullable = false, length = 120)
    private String orderId;

    @Column(name = "first_message_id", nullable = false)
    private UUID firstMessageId;

    @Column(name = "consumer_name", length = 80)
    private String consumerName;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt;

    public IdempotencyKeyEntity() {
    }

    public IdempotencyKeyEntity(String idempotencyKey, String orderId, UUID firstMessageId, String consumerName, Instant processedAt) {
        this.idempotencyKey = idempotencyKey;
        this.orderId = orderId;
        this.firstMessageId = firstMessageId;
        this.consumerName = consumerName;
        this.processedAt = processedAt;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getOrderId() {
        return orderId;
    }

    public UUID getFirstMessageId() {
        return firstMessageId;
    }

    public String getConsumerName() {
        return consumerName;
    }

    public Instant getProcessedAt() {
        return processedAt;
    }
}
