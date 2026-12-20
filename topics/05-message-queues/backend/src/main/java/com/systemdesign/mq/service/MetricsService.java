package com.systemdesign.mq.service;

import com.systemdesign.mq.model.ApiDtos.MetricsResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class MetricsService {

    private final AtomicLong published = new AtomicLong();
    private final AtomicLong processed = new AtomicLong();
    private final AtomicLong retried = new AtomicLong();
    private final AtomicLong deadLettered = new AtomicLong();
    private final AtomicLong deduplicated = new AtomicLong();
    private final AtomicLong replayed = new AtomicLong();
    private final AtomicLong duplicateProcessed = new AtomicLong();
    private final AtomicLong fanoutAuditProcessed = new AtomicLong();
    private final AtomicLong fanoutAnalyticsProcessed = new AtomicLong();
    private final AtomicLong processingTimeTotalMs = new AtomicLong();
    private final AtomicLong processingTimeCount = new AtomicLong();
    private final ConcurrentHashMap<String, AtomicLong> consumerCounts = new ConcurrentHashMap<>();

    public void recordPublished() {
        published.incrementAndGet();
    }

    public void recordProcessed(String consumerName, long durationMs, boolean wasDuplicateWithoutGuard) {
        processed.incrementAndGet();
        processingTimeTotalMs.addAndGet(Math.max(0L, durationMs));
        processingTimeCount.incrementAndGet();
        if (consumerName != null && !consumerName.isBlank()) {
            consumerCounts.computeIfAbsent(consumerName, k -> new AtomicLong()).incrementAndGet();
        }
        if (wasDuplicateWithoutGuard) {
            duplicateProcessed.incrementAndGet();
        }
    }

    public void recordRetried() {
        retried.incrementAndGet();
    }

    public void recordDeadLettered() {
        deadLettered.incrementAndGet();
    }

    public void recordDeduplicated() {
        deduplicated.incrementAndGet();
    }

    public void recordReplayed(int count) {
        if (count > 0) {
            replayed.addAndGet(count);
        }
    }

    public void recordFanoutAuditProcessed() {
        fanoutAuditProcessed.incrementAndGet();
    }

    public void recordFanoutAnalyticsProcessed() {
        fanoutAnalyticsProcessed.incrementAndGet();
    }

    public MetricsResponse snapshot(long totalIdempotencyKeys) {
        long count = processingTimeCount.get();
        double avgMs = count == 0 ? 0.0 : Math.round(((double) processingTimeTotalMs.get() / count) * 100.0) / 100.0;

        Map<String, Long> breakdown = new TreeMap<>();
        consumerCounts.forEach((k, v) -> breakdown.put(k, v.get()));

        return new MetricsResponse(
                published.get(),
                processed.get(),
                retried.get(),
                deadLettered.get(),
                deduplicated.get(),
                replayed.get(),
                duplicateProcessed.get(),
                fanoutAuditProcessed.get(),
                fanoutAnalyticsProcessed.get(),
                avgMs,
                breakdown,
                totalIdempotencyKeys,
                Instant.now()
        );
    }

    public void reset() {
        published.set(0);
        processed.set(0);
        retried.set(0);
        deadLettered.set(0);
        deduplicated.set(0);
        replayed.set(0);
        duplicateProcessed.set(0);
        fanoutAuditProcessed.set(0);
        fanoutAnalyticsProcessed.set(0);
        processingTimeTotalMs.set(0);
        processingTimeCount.set(0);
        consumerCounts.clear();
    }
}
