# 04 — Interactive Consistent Hashing Lab

An interactive system design lab backed by **4 real Redis 7.4 shards** (`6384–6387`) demonstrating how consistent hashing minimizes key migration when nodes join or leave, how **virtual nodes (vnodes)** eliminate skew, and how **hot-key salting** prevents celebrity-key overload.

---

## Architecture

```mermaid
flowchart LR
    UI["Next.js 16 Dashboard\n(http://localhost:3004)"]
    API["Spring Boot 4.2.1 API\n(Jackson 3, http://localhost:8084/api/v1)"]
    S1[("shard-1\nRedis 7.4 :6384")]
    S2[("shard-2\nRedis 7.4 :6385")]
    S3[("shard-3\nRedis 7.4 :6386")]
    S4[("shard-4\nRedis 7.4 :6387")]

    UI -->|REST / JSON| API
    API -->|Ring Lookup| S1
    API -->|Ring Lookup| S2
    API -->|Ring Lookup| S3
    API -->|Join / Leave| S4
```

| Service | Container | Port | Purpose |
|---------|-----------|------|---------|
| Backend API | Spring Boot `4.2.1` | `8084` | `TreeMap` hash ring over `[0, 2^32-1]`, live migration engine |
| Frontend UI | Next.js `16.5.3` | `3004` | Circular SVG hash ring, shard inspector, rebalance & vnode labs |
| Redis Shard 1–4 | `docker.io/library/redis:7.4-alpine` | `6384–6387` | 4 independent physical shard instances |

---

## Core Concepts

### 1. Hash Ring Mechanics (`[0, 2^32 - 1]`)
Every node label (`shard-1#vn0`, …) and key is hashed with SHA-256 (unsigned top 32 bits) onto a circle spanning `0°–360°`. Lookups call `TreeMap.ceilingEntry(hash(key))` and walk clockwise to the first virtual node; if none is `>= hash(key)`, the lookup wraps past `360°` to `firstEntry()`.

### 2. Virtual Nodes & Skew Reduction
With only **1 physical node position** per shard, random hash spacing can leave one shard owning 50%+ of the ring. Adding `V` virtual nodes per shard splits ownership across `N × V` arcs so standard deviation falls roughly with **`1 / √V`** (e.g., going from `vnodes=1` to `vnodes=100` dramatically flattens distribution skew).

### 3. Modulo vs. Consistent Hashing Migration Cost
| Transition | Modulo (`hash(k) % N`) | Consistent Hashing (`~K/N`) |
|------------|------------------------|-----------------------------|
| 3 → 4 shards (Join) | **~75%** keys reshuffled | **~25%** keys migrated |
| 4 → 3 shards (Leave) | **~75%** keys reshuffled | **~25%** keys migrated |

### 4. Hot-Key Salting
Even a balanced ring cannot stop one viral key (e.g., `celebrity:feed`) from hitting a single shard 100% of the time. Enabling **hot-key salting** appends a bounded salt suffix (`key#0` … `key#B-1`), spreading traffic across up to `B` shards at the cost of checking/aggregating across buckets on reads.

---

## Quick Start

### 1. Start the 4 Redis Shards

```bash
cd topics/04-consistent-hashing
docker-compose up -d
```

### 2. Start the Spring Boot Backend

```bash
cd topics/04-consistent-hashing/backend
mvn spring-boot:run
```

API base URL: `http://localhost:8084/api/v1`

### 3. Start the Next.js Frontend

```bash
cd topics/04-consistent-hashing/frontend
pnpm install
pnpm dev
```

Open **`http://localhost:3004`**.

---

## `curl` Examples

```bash
# Health across all 4 Redis shards
curl -s http://localhost:8084/api/v1/health

# Read current ring configuration & state
curl -s http://localhost:8084/api/v1/config
curl -s http://localhost:8084/api/v1/ring/state

# Store and fetch a key (returns HTTP 404 with trace if missing)
curl -s -X PUT http://localhost:8084/api/v1/keys \
  -H "Content-Type: application/json" \
  -d '{"key": "user:1001", "value": "alice"}'
curl -s http://localhost:8084/api/v1/keys/user:1001

# Seed 200 keys and join/leave shard-4 to observe live migration
curl -s -X POST http://localhost:8084/api/v1/experiments/seed-keys \
  -H "Content-Type: application/json" \
  -d '{"count": 200, "prefix": "item:"}'
curl -s -X POST http://localhost:8084/api/v1/ring/nodes/shard-4/join
curl -s -X POST http://localhost:8084/api/v1/ring/nodes/shard-4/leave

# Compare Consistent Hash vs Modulo rebalance cost
curl -s -X POST http://localhost:8084/api/v1/experiments/compare-rebalance \
  -H "Content-Type: application/json" \
  -d '{"keyCount": 1000, "vnodes": 50}'

# VNode sweep (skew vs vnodes/node) and Hot-Key Salting demo
curl -s -X POST http://localhost:8084/api/v1/experiments/vnode-sweep \
  -H "Content-Type: application/json" \
  -d '{"keyCount": 1000}'
curl -s -X POST http://localhost:8084/api/v1/experiments/hot-key \
  -H "Content-Type: application/json" \
  -d '{"key": "viral:post", "requests": 120, "saltBuckets": 4}'

# Flush keys & reset metrics
curl -s -X POST http://localhost:8084/api/v1/keys/flush
curl -s -X POST http://localhost:8084/api/v1/metrics/reset
```

---

## Troubleshooting

- **Podman / standalone compose:** Use `docker-compose` (with a hyphen). Images use fully qualified `docker.io/...` names.
- **PowerShell `npm` blocked:** Always use `pnpm` instead of bare `npm`/`npx`.
- **Port conflict (`6384–6387`, `8084`, `3004`):** Override via environment variables or stop conflicting processes.
