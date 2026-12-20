# 01 — Interactive Caching Strategies Lab

An interactive system design lab that lets you observe real caching mechanics live against **Redis 7.4** and **PostgreSQL 16**—complete with strategy switching, live Redis `CONFIG SET` eviction policies, TTL inspection, micro-trace latency breakdowns, failure mode simulators (Stampede, Penetration, Avalanche), and a benchmark tool.

---

## Architecture

```mermaid
flowchart LR
    Browser["Browser / Learner"]
    UI["Next.js 16 Dashboard\n(http://localhost:3000)"]
    API["Spring Boot 4.2.1 API\n(Jackson 3, http://localhost:8080/api/v1)"]
    Redis[("Redis 7.4 Cache\n(maxmemory 64MB, :6379)")]
    PG[("PostgreSQL 16 DB\n(Source of Truth, :5432)")]
    RI["RedisInsight UI (optional)\n(--profile ui, :5540)"]

    Browser --> UI
    UI -->|REST / JSON + Polling| API
    API -->|GET / SETEX / DEL / EXPIRE / CONFIG| Redis
    API -->|JPA / SQL + Simulated Latency| PG
    RI -.->|Inspect Keyspace| Redis
```

### Backing Infrastructure

| Service | Image | Container | Port | Purpose |
|---------|-------|-----------|------|---------|
| PostgreSQL 16 | `docker.io/library/postgres:16-alpine` | `sd-caching-postgres` | `5432` | Durable source of truth seeded with 15 products (`init.sql`) |
| Redis 7.4 | `docker.io/library/redis:7.4-alpine` | `sd-caching-redis` | `6379` | Pure in-memory cache (`maxmemory 64mb`, `appendonly no`) |
| RedisInsight *(optional)* | `docker.io/redis/redisinsight:latest` | `sd-caching-redisinsight` | `5540` | Optional GUI enabled with `--profile ui` |

---

## Prerequisites

- **Docker Desktop** or **Podman** (with standalone `docker-compose`)
- **Java 21+** (Spring Boot **4.2.1** with **Jackson 3**) and **Maven 3.9+** (or `./mvnw`)
- **Node.js 20+** and **pnpm** (`npm.ps1` may be restricted on Windows PowerShell; use `pnpm`)

---

## Quick Start

### 1. Start PostgreSQL & Redis

```bash
cd topics/01-caching

# Docker Desktop
docker compose up -d

# Podman / standalone docker-compose
docker-compose up -d
```

Optional — include RedisInsight GUI at `http://localhost:5540`:

```bash
docker-compose --profile ui up -d
```

Verify both containers are healthy:

```bash
docker ps
docker exec sd-caching-postgres psql -U caching_user -d caching_lab -c "SELECT count(*) FROM products;"
docker exec sd-caching-redis redis-cli ping
docker exec sd-caching-redis redis-cli CONFIG GET maxmemory-policy
```

Expected: `15` rows in `products`, `PONG` from Redis, and `allkeys-lru`.

### 2. Start the Spring Boot Backend

```bash
cd topics/01-caching/backend
mvn spring-boot:run
```

API base URL: `http://localhost:8080/api/v1`

### 3. Start the Next.js Frontend

```bash
cd topics/01-caching/frontend
pnpm install
pnpm dev
```

Open **`http://localhost:3000`**.

---

## Caching Strategies Comparison

Switch between all five strategies live from the **Playground & Controls** tab or via `PUT /api/v1/cache/config`:

| Strategy | Read Path | Write Path | Consistency | Write Latency | Best Fit | Key Risk / Trade-off |
|----------|-----------|------------|-------------|---------------|----------|----------------------|
| **`CACHE_ASIDE`** *(Lazy Loading)* | App checks Redis; on miss, loads from DB and populates Redis | App writes to DB, then invalidates (`DEL`) cache key | Eventual | Fast (DB + `DEL`) | Read-heavy general workloads | Initial cold-miss latency; brief stale window under concurrent read+write |
| **`READ_THROUGH`** | Cache layer transparently handles DB lookup and population on miss | App writes to DB and invalidates cache | Eventual | Fast | Clean separation of data-access logic | Same cold-miss penalty; library/provider must understand DB schema |
| **`WRITE_THROUGH`** | Read from Redis (populated on write or miss) | App writes to DB **and** synchronously updates Redis | Strong | Higher (DB + Redis `SETEX`) | Read-after-write consistency; frequently re-read updates | Writes pollute cache with data that may never be read |
| **`WRITE_BEHIND`** *(Write-Back)* | Read from Redis (always hot for written keys) | App updates Redis immediately and flushes to DB asynchronously after `writeBehindDelayMs` | Eventual (DB lags Redis) | **Lowest** (Redis speed only) | Write-heavy workloads, counters, telemetry bursts | **Durability risk:** un-flushed writes can be lost if the cache crashes |
| **`WRITE_AROUND`** | Cache-aside reads; misses load from DB into Redis | App writes straight to DB (bypasses/invalidates Redis) | Eventual | Moderate (DB only) | Write-once / rarely re-read data (logs, archival records) | Subsequent read suffers a cache miss |

---

## Redis Eviction Policies

Configured in [`infra/redis/redis.conf`](./infra/redis/redis.conf) with `maxmemory 64mb` and adjustable live via Redis `CONFIG SET maxmemory-policy <policy>`:

| Policy | Behavior When `maxmemory` Is Reached | When to Use |
|--------|--------------------------------------|-------------|
| `allkeys-lru` *(default)* | Evicts least recently used keys across **all** keys | Best general-purpose cache when access follows recency |
| `allkeys-lfu` | Evicts least frequently used keys across **all** keys | Hot-item workloads where rare bursts shouldn't evict staples |
| `volatile-lru` | Evicts LRU keys **only** among keys with a TTL set | Mixed Redis instances holding both ephemeral cache and permanent keys |
| `volatile-ttl` | Evicts expiring keys with the **shortest remaining TTL** | Preferring to drop items that are about to expire anyway |
| `allkeys-random` | Evicts random keys uniformly | Uniform access patterns where tracking recency adds little value |
| `noeviction` | Rejects write commands with an OOM error; reads continue | Durable/critical data where silent eviction is unacceptable |

> **Why `appendonly no`?**
> This lab configures Redis as a pure ephemeral cache (`appendonly no`, `save ""`). PostgreSQL is the durable source of truth, so restarting Redis cleanly demonstrates cold-cache warm-up without masking behavior with stale snapshots.

---

## Failure Modes & Mitigations

### 1. Cache Stampede (Thundering Herd)
- **What happens:** A popular hot key expires (or is invalidated), and dozens of concurrent requests simultaneously see a cache `MISS` and slam PostgreSQL with identical queries.
- **Lab mitigation:** Toggle **Stampede Protection** ON. The backend applies per-key double-checked locking (`ReentrantLock`): the first thread queries PostgreSQL and populates Redis, while waiting threads re-read Redis and return with `cacheStatus: "STAMPEDE_COALESCED"`.
- **Production patterns:** Mutex / singleflight coalescing, probabilistic early expiration (XFetch), background refresh-ahead workers.

### 2. Cache Penetration
- **What happens:** Repeated requests for IDs that do not exist (e.g., `99999`) miss both Redis and PostgreSQL on every call, bypassing the cache completely.
- **Lab mitigation:** Toggle **Null Caching** ON. Missing products store a short-lived `"__NULL__"` sentinel in Redis (`cacheStatus: "NULL_HIT"`), blocking repeated DB queries for the same invalid ID.
- **Production patterns:** Short-TTL null caching, **Bloom Filters** placed before Redis for random/adversarial nonexistent keys, strict request validation.

### 3. Cache Avalanche
- **What happens:** A large batch of keys is populated with the exact same TTL (e.g., during a bulk warm-up) and expires simultaneously, causing a sudden spike of DB traffic.
- **Production mitigations:** Add randomized **TTL jitter** (e.g., `baseTtl + random(0, 20%)`), stagger warm-ups, use circuit breakers / stale-while-revalidate fallbacks, and run highly available Redis replicas.

---

## Hands-On Lab Walkthrough

The UI dashboard organizes experiments into **4 tabs**:

1. **Playground & Controls**
   - Click `GET` on product `#1` twice: observe `MISS` (~250ms DB latency) followed by `HIT` (~1–3ms Redis latency) in the **Live Request Micro-Trace Panel** and animated SVG flow diagram.
   - Toggle **Cache Enabled** OFF and click `GET` again to verify `BYPASSED`. Re-enable it.
   - Switch strategy to **`WRITE_THROUGH`**, edit a product, and watch Redis update synchronously (`WRITE_THROUGH`).
   - Switch strategy to **`WRITE_BEHIND`**, edit a product, and observe fast `WRITE_BEHIND` response plus the **pending write-behind** counter draining after `writeBehindDelayMs`.
2. **Redis Inspector & Console**
   - Watch real-time 1-second TTL countdown bars tick down for `product:*` and `products:all`.
   - Override a key's TTL inline (`EXPIRE`), evict individual keys (`DEL`), warm the cache, or flush all keys.
   - Inspect the SVG **Hit-vs-Miss Latency Bar Chart** and live **Redis / SQL Command Console**.
3. **Failure & Benchmark Labs**
   - Run **Cache Stampede** with protection **OFF** vs **ON** and compare DB queries executed vs coalesced requests.
   - Run **Cache Penetration** on ID `99999` with null caching **OFF** vs **ON**.
   - Run **Cache vs DB Latency Benchmark** to measure the speedup factor on your machine.
4. **Learn & Trivia**
   - Track progress through the 6-step interactive lab checklist (persisted in `localStorage`).
   - Test your mastery with the 10-question caching trivia quiz.

---

## `curl` API Examples

Base URL: `http://localhost:8080/api/v1`

### Health & Configuration

```bash
# Check Postgres & Redis connectivity
curl -s http://localhost:8080/api/v1/health

# Read active cache configuration
curl -s http://localhost:8080/api/v1/cache/config

# Switch to WRITE_BEHIND with 60s TTL and stampede protection
curl -s -X PUT http://localhost:8080/api/v1/cache/config \
  -H "Content-Type: application/json" \
  -d '{
    "cacheEnabled": true,
    "strategy": "WRITE_BEHIND",
    "ttlSeconds": 60,
    "simulatedDbLatencyMs": 250,
    "evictionPolicy": "allkeys-lru",
    "maxMemoryMb": 64,
    "stampedeProtection": true,
    "nullCachingEnabled": false,
    "writeBehindDelayMs": 1500
  }'
```

### Products CRUD & Bypass

```bash
# Cold read (MISS) then warm read (HIT)
curl -s http://localhost:8080/api/v1/products/1
curl -s http://localhost:8080/api/v1/products/1

# Force bypass cache
curl -s "http://localhost:8080/api/v1/products/1?bypassCache=true"

# Missing product (returns HTTP 404 with JSON trace body)
curl -i -s http://localhost:8080/api/v1/products/99999

# Update product #1 (behavior depends on active write strategy)
curl -s -X PUT http://localhost:8080/api/v1/products/1 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Distributed SQL Engine v2",
    "category": "Databases",
    "description": "Updated with geo-partitioning.",
    "price": 1599.00,
    "stock": 20
  }'
```

### Keyspace, Metrics & Experiments

```bash
# Inspect live Redis keys and TTLs
curl -s http://localhost:8080/api/v1/cache/keys

# Update TTL for a specific key
curl -s -X PUT "http://localhost:8080/api/v1/cache/keys/ttl?key=product:1" \
  -H "Content-Type: application/json" \
  -d '{"ttlSeconds": 120}'

# Evict a single key
curl -s -X DELETE "http://localhost:8080/api/v1/cache/keys?key=product:1"

# Warm / flush cache
curl -s -X POST http://localhost:8080/api/v1/cache/warm
curl -s -X POST http://localhost:8080/api/v1/cache/flush

# Fetch metrics & command log
curl -s http://localhost:8080/api/v1/cache/metrics

# Run failure & benchmark experiments
curl -s -X POST http://localhost:8080/api/v1/experiments/stampede \
  -H "Content-Type: application/json" \
  -d '{"productId": 1, "concurrency": 12}'

curl -s -X POST http://localhost:8080/api/v1/experiments/penetration \
  -H "Content-Type: application/json" \
  -d '{"missingId": 99999, "requests": 8}'

curl -s -X POST http://localhost:8080/api/v1/experiments/benchmark \
  -H "Content-Type: application/json" \
  -d '{"productId": 1, "iterations": 10}'
```

---

## Troubleshooting

- **Podman vs Docker Desktop command:** If `docker compose` returns an unknown command error, run `docker-compose` (with a hyphen). Both work identically with this lab's `docker-compose.yml`.
- **Image pull errors on Podman:** All images use fully qualified names (`docker.io/...`). Verify your container runtime has internet access and the Podman machine is started (`podman machine list`).
- **Windows PowerShell `npm` script policy error:** Use `pnpm` instead of `npm` or `npx` (or call `npm.cmd` / `npx.cmd`).
- **Port already in use (`5432`, `6379`, `8080`, `3000`):** Stop conflicting local services or adjust ports in `docker-compose.yml` / environment variables (`DB_PORT`, `REDIS_PORT`, `SERVER_PORT`, `NEXT_PUBLIC_API_URL`).
- **Resetting database seed cleanly:** Run `docker-compose down -v` and then `docker-compose up -d` to recreate volumes and re-run `init.sql`.
- **Inspecting container logs:** `docker logs sd-caching-postgres` or `docker logs sd-caching-redis`.
