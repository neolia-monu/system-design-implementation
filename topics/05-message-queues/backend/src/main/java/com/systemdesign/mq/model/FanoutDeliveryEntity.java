package com.systemdesign.mq.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "fanout_deliveries")
public class FanoutDeliveryEntity {

    @Id
    private UUID id;

    @Column(name = "message_id", nullable = false)
    private UUID messageId;

    @Column(name = "order_id", nullable = false, length = 120)
    private String orderId;

    @Column(name = "queue_name", nullable = false, length = 80)
    private String queueName;

    @Column(name = "consumer_name", nullable = false, length = 80)
    private String consumerName;

    @Column(name = "payload", nullable = false, columnDefinition = "TEXT")
    private String payload;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public FanoutDeliveryEntity() {
    }

    public FanoutDeliveryEntity(UUID id, UUID messageId, String orderId, String queueName, String consumerName, String payload, Instant createdAt) {
        this.id = id;
        this.messageId = messageId;
        this.orderId = orderId;
        this.queueName = queueName;
        this.consumerName = consumerName;
        this.payload = payload;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public UUID getMessageId() {
        return messageId;
    }

    public String getOrderId() {
        return orderId;
    }

    public String getQueueName() {
        return queueName;
    }

    public String getConsumerName() {
        return consumerName;
    }

    public String getPayload() {
        return payload;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
