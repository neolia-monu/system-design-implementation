package com.systemdesign.sharding.service;

import com.systemdesign.sharding.config.ShardDataSourceConfig;
import com.systemdesign.sharding.model.OrderRecord;
import com.systemdesign.sharding.model.ShardsOverviewResponse.PendingLagItem;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class ReplicationService {

    private static final Logger log = LoggerFactory.getLogger(ReplicationService.class);

    private static final String UPSERT_ORDER_SQL = """
            INSERT INTO orders (order_id, user_id, region, amount, status, shard_source, version, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (order_id) DO UPDATE SET
                user_id = EXCLUDED.user_id,
                region = EXCLUDED.region,
                amount = EXCLUDED.amount,
                status = EXCLUDED.status,
                shard_source = EXCLUDED.shard_source,
                version = EXCLUDED.version,
                updated_at = EXCLUDED.updated_at
            """;

    private final JdbcTemplate replicaJdbc;
    private final LabStateService state;
    private final ScheduledExecutorService scheduler;
    private final ConcurrentHashMap<Long, PendingReplication> pending = new ConcurrentHashMap<>();
    private final AtomicLong taskSeq = new AtomicLong(1);
    private final AtomicLong generation = new AtomicLong(0);

    public ReplicationService(
            @Qualifier("replicaJdbcTemplate") JdbcTemplate replicaJdbc,
            LabStateService state
    ) {
        this.replicaJdbc = replicaJdbc;
        this.state = state;
        this.scheduler = Executors.newScheduledThreadPool(2, r -> {
            Thread t = new Thread(r, "async-replica-shipper");
            t.setDaemon(true);
            return t;
        });
    }

    public void enqueueReplication(OrderRecord order, int lagMs) {
        long taskId = taskSeq.getAndIncrement();
        long currentGen = generation.get();
        int safeLag = Math.max(0, Math.min(5000, lagMs));
        Instant enqueuedAt = Instant.now();
        Instant applyAt = enqueuedAt.plusMillis(safeLag);

        state.recordReplicationQueued();
        state.recordUserWrite(order.userId(), order.shardSource(), safeLag);

        Runnable applyTask = () -> applyToReplica(taskId, currentGen, order);
        ScheduledFuture<?> future = scheduler.schedule(applyTask, safeLag, TimeUnit.MILLISECONDS);
        PendingReplication record = new PendingReplication(taskId, order, enqueuedAt, applyAt, future);
        pending.put(taskId, record);

        // If lag is 0 and task already executed synchronously/quickly, make sure cleanup happened
        if (future.isDone()) {
            pending.remove(taskId);
        }
    }

    private void applyToReplica(long taskId, long taskGen, OrderRecord order) {
        try {
            if (taskGen != generation.get()) {
                return;
            }
            long startNs = System.nanoTime();
            replicaJdbc.update(
                    UPSERT_ORDER_SQL,
                    order.orderId(),
                    order.userId(),
                    order.region(),
                    order.amount(),
                    order.status(),
                    order.shardSource(),
                    order.version(),
                    Timestamp.from(order.createdAt()),
                    Timestamp.from(order.updatedAt())
            );
            double ms = (System.nanoTime() - startNs) / 1_000_000.0;
            state.recordReplicationCompleted();
            state.logQuery(
                    "REPLICATE",
                    ShardDataSourceConfig.REPLICA_ID,
                    "INSERT INTO orders ... ON CONFLICT (order_id) DO UPDATE [src=" + order.shardSource() + "]",
                    "Replicated " + order.orderId() + " (userId=" + order.userId() + ") from " + order.shardSource(),
                    ms,
                    "APPLIED"
            );
        } catch (Exception ex) {
            log.warn("Async replication failed for order {}: {}", order.orderId(), ex.getMessage());
            state.logQuery(
                    "REPLICATE",
                    ShardDataSourceConfig.REPLICA_ID,
                    "INSERT INTO orders ... [order_id=" + order.orderId() + "]",
                    "Replication failed: " + ex.getMessage(),
                    0.0,
                    "ERROR"
            );
        } finally {
            pending.remove(taskId);
        }
    }

    public int getPendingCount() {
        return pending.size();
    }

    public List<PendingLagItem> getPendingLagItems() {
        Instant now = Instant.now();
        List<PendingLagItem> items = new ArrayList<>();
        for (PendingReplication pr : pending.values()) {
            long remaining = Math.max(0L, pr.applyAt().toEpochMilli() - now.toEpochMilli());
            items.add(new PendingLagItem(
                    pr.order().orderId(),
                    pr.order().userId(),
                    pr.order().shardSource(),
                    pr.enqueuedAt(),
                    pr.applyAt(),
                    remaining
            ));
        }
        items.sort(Comparator.comparing(PendingLagItem::applyAt));
        return items;
    }

    public void cancelAllPending() {
        generation.incrementAndGet();
        for (PendingReplication pr : pending.values()) {
            pr.future().cancel(false);
        }
        pending.clear();
        state.clearWriteFences();
    }

    @PreDestroy
    public void shutdown() {
        cancelAllPending();
        scheduler.shutdownNow();
    }

    private record PendingReplication(
            long taskId,
            OrderRecord order,
            Instant enqueuedAt,
            Instant applyAt,
            ScheduledFuture<?> future
    ) {
    }
}
