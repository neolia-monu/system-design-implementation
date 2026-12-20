package com.systemdesign.caching.config;

import com.systemdesign.caching.model.Product;
import com.systemdesign.caching.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final ProductRepository productRepository;

    public DataSeeder(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Override
    public void run(String... args) {
        try {
            long existingCount = productRepository.count();
            if (existingCount > 0) {
                log.info("Database already contains {} products; skipping fallback seeding.", existingCount);
                return;
            }

            List<Product> seedProducts = List.of(
                    new Product("SYS-DB-01", "PostgreSQL HA Cluster Blueprint", "Databases",
                            "Primary-replica streaming replication reference guide with Patroni failover and connection pooling.",
                            new BigDecimal("49.99"), 42),
                    new Product("SYS-DB-02", "B-Tree & LSM-Tree Indexing Deep Dive", "Databases",
                            "Practical internals workbook comparing read amplification, write amplification, and compaction.",
                            new BigDecimal("39.50"), 68),
                    new Product("SYS-CH-01", "Redis 7.4 Eviction Policy Lab Kit", "Caching",
                            "Benchmarks and workload simulations for LRU, LFU, volatile-ttl, and noeviction policies.",
                            new BigDecimal("34.99"), 95),
                    new Product("SYS-CH-02", "Multi-Tier CDN & Edge Cache Playbook", "Caching",
                            "Architecture patterns combining L1 in-process cache, L2 Redis cluster, and edge surrogate keys.",
                            new BigDecimal("44.00"), 54),
                    new Product("SYS-NET-01", "L4/L7 Load Balancer Traffic Simulator", "Networking",
                            "Config templates for consistent hashing, weighted round robin, and active health checks.",
                            new BigDecimal("59.00"), 31),
                    new Product("SYS-NET-02", "gRPC & HTTP/3 Low-Latency Toolkit", "Networking",
                            "Multiplexing, head-of-line blocking mitigation, and protobuf schema evolution guidelines.",
                            new BigDecimal("42.75"), 47),
                    new Product("SYS-MSG-01", "Kafka Partitioning & Consumer Group Guide", "Messaging",
                            "Throughput tuning playbook for replication factor, acks=all, and rebalance avoidance.",
                            new BigDecimal("54.99"), 38),
                    new Product("SYS-MSG-02", "Dead-Letter Queue & Retry Backoff Patterns", "Messaging",
                            "Exponential backoff with jitter, idempotency keys, and poison-pill isolation strategies.",
                            new BigDecimal("29.99"), 110),
                    new Product("SYS-CMP-01", "Kubernetes Pod Autoscaling Field Manual", "Compute",
                            "Tuning HPA, KEDA event-driven scalers, and pod disruption budgets under burst load.",
                            new BigDecimal("47.50"), 62),
                    new Product("SYS-CMP-02", "JVM 21 Virtual Threads Concurrency Kit", "Compute",
                            "Structured concurrency patterns, pinning diagnostics, and throughput profiling recipes.",
                            new BigDecimal("36.00"), 84),
                    new Product("SYS-OBS-01", "OpenTelemetry Distributed Tracing Starter", "Observability",
                            "End-to-end context propagation across HTTP, gRPC, Redis, and async queue workers.",
                            new BigDecimal("38.99"), 73),
                    new Product("SYS-OBS-02", "RED & USE Metrics Dashboard Templates", "Observability",
                            "Production SLO burn-rate alerts, tail-latency heatmaps, and error-budget runbooks.",
                            new BigDecimal("27.50"), 120),
                    new Product("SYS-SEC-01", "Zero-Trust mTLS & JWT Rotation Guide", "Security",
                            "Automated certificate rotation, short-lived access tokens, and key revocation lists.",
                            new BigDecimal("52.00"), 29),
                    new Product("SYS-STR-01", "Object Storage Multipart Upload Spec", "Storage",
                            "Presigned URL pipelines, erasure coding durability math, and lifecycle tiering rules.",
                            new BigDecimal("41.25"), 56),
                    new Product("SYS-STR-02", "Distributed Write-Ahead Log Design Pack", "Storage",
                            "Segment rolling, CRC checksum verification, and crash-recovery replay techniques.",
                            new BigDecimal("64.99"), 19)
            );

            productRepository.saveAll(seedProducts);
            log.info("Seeded {} technical products into PostgreSQL via fallback DataSeeder.", seedProducts.size());
        } catch (Exception ex) {
            log.warn("Fallback DataSeeder could not run at startup (DB may be unavailable yet): {}", ex.getMessage());
        }
    }
}
