package com.systemdesign.mq.service;

import com.systemdesign.mq.model.ApiDtos.MetricsResponse;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MetricsServiceTest {

    @Test
    void tracksAllCountersAveragesAndConsumerBreakdown() {
        MetricsService metrics = new MetricsService();

        metrics.recordPublished();
        metrics.recordPublished();
        metrics.recordProcessed("worker-a", 100L, false);
        metrics.recordProcessed("worker-b", 200L, true);
        metrics.recordRetried();
        metrics.recordDeadLettered();
        metrics.recordDeduplicated();
        metrics.recordReplayed(2);
        metrics.recordFanoutAuditProcessed();
        metrics.recordFanoutAnalyticsProcessed();

        MetricsResponse snap = metrics.snapshot(5L);

        assertEquals(2L, snap.published());
        assertEquals(2L, snap.processed());
        assertEquals(1L, snap.retried());
        assertEquals(1L, snap.deadLettered());
        assertEquals(1L, snap.deduplicated());
        assertEquals(2L, snap.replayed());
        assertEquals(1L, snap.duplicateProcessed());
        assertEquals(1L, snap.fanoutAuditProcessed());
        assertEquals(1L, snap.fanoutAnalyticsProcessed());
        assertEquals(150.0, snap.avgProcessingMs());
        assertEquals(1L, snap.consumerBreakdown().get("worker-a"));
        assertEquals(1L, snap.consumerBreakdown().get("worker-b"));
        assertEquals(5L, snap.totalIdempotencyKeys());
    }

    @Test
    void resetClearsCountersAndBreakdown() {
        MetricsService metrics = new MetricsService();
        metrics.recordPublished();
        metrics.recordProcessed("worker-a", 50L, true);
        metrics.recordRetried();
        metrics.recordDeadLettered();

        metrics.reset();
        MetricsResponse snap = metrics.snapshot(0L);

        assertEquals(0L, snap.published());
        assertEquals(0L, snap.processed());
        assertEquals(0L, snap.retried());
        assertEquals(0L, snap.deadLettered());
        assertEquals(0L, snap.duplicateProcessed());
        assertEquals(0.0, snap.avgProcessingMs());
        assertTrue(snap.consumerBreakdown().isEmpty());
    }
}
