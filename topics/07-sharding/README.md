# 07 · Database Sharding & Async Replication Lab

Interactive telemetry lab backed by **4 real PostgreSQL 16 containers** (`shard-0`, `shard-1`, `shard-2`, and async read replica `replica-0`), a **Spring Boot 4.2.1** shard router (`:8087`), and a **Next.js 16.5.3** telemetry UI (`:3007`).

## Core Concepts Covered

### 1. Sharding Strategies
| Strategy | Routing Rule | Strengths | Trade-offs |
| --- | --- | --- | --- |
| **`HASH_MODULO`** | `abs(Objects.hashCode(userId)) % 3` | Even write & read distribution across uniform/sequential IDs | Range queries & non-key filters require **scatter-gather**; naive `mod N` reshuffles keys on resize |
| **`RANGE_BASED`** | `< 1000 -> shard-0`, `1000..1999 -> shard-1`, `>= 2000 -> shard-2` | Fast contiguous range scans; easy archival by range | Severe **hot-shard skew** when new/celebrity users cluster in one range |
| **`GEO_DIRECTORY`** | `US`/`AMER -> shard-0`, `EU`/`EMEA -> shard-1`, `APAC`/`ASIA -> shard-2` | Data residency compliance & low regional latency | Traffic skew follows regional demand spikes (e.g., `APAC_SPIKE`) |

### 2. Targeted Lookups vs Scatter-Gather
- **Targeted lookup** (`/api/v1/orders/lookup`) supplies the shard key (`userId` for Hash/Range, `region` for Geo), routing to **1 shard** (or `replica-0`).
- **Scatter-gather** (`/api/v1/orders/scatter-gather`) lacks the shard key and queries **all 3 primaries in parallel** (`ExecutorService`), merges/sorts results, and pays tail latency (`max(shard_0, shard_1, shard_2)`).

### 3. Async Replication Lag & Read-Your-Own-Writes (RYOW)
Every primary write asynchronously queues a delayed upsert to `replica-0` using `replicationLagMs` (`0–5000ms`):
- **`readFromReplica=true, readYourWritesEnabled=false`**: Immediately reading after a write hits `replica-0` before replication finishes, causing a **stale read / missing row**.
- **`readFromReplica=true, readYourWritesEnabled=true`**: The router tracks recent write timestamps per `userId` and pins that user's reads to the **primary shard** until `replicationLagMs` elapses, eliminating self-inflicted stale reads while offloading everyone else to `replica-0`.

## Ports & Services
| Service | Host Port | Container / Runtime |
| --- | --- | --- |
| Backend API | `8087` | Spring Boot `4.2.1` (Java 21) |
| Frontend UI | `3007` | Next.js `16.5.3` + React `19.3.1` |
| `sd-sh-shard-0` | `5440` | `docker.io/library/postgres:16-alpine` |
| `sd-sh-shard-1` | `5441` | `docker.io/library/postgres:16-alpine` |
| `sd-sh-shard-2` | `5442` | `docker.io/library/postgres:16-alpine` |
| `sd-sh-replica-0` | `5443` | `docker.io/library/postgres:16-alpine` |

Database credentials (all 4 containers): user `shard_user`, password `shard_pass`, database `shard_lab`.

## Quick Start

### 1. Start PostgreSQL Shards & Replica
```powershell
cd topics/07-sharding
docker-compose.exe up -d
docker-compose.exe ps
```

### 2. Start Backend (`:8087`)
```powershell
cd topics/07-sharding/backend
mvn test
mvn spring-boot:run
```

### 3. Start Frontend (`:3007`)
```powershell
cd topics/07-sharding/frontend
Copy-Item .env.example .env.local -ErrorAction SilentlyContinue
pnpm install
pnpm dev
```

Open `http://localhost:3007`.

### 4. Stop & Clean Up
```powershell
cd topics/07-sharding
docker-compose.exe down
```

## Sample `curl` Commands

```powershell
# Health of all 4 Postgres nodes
curl.exe http://localhost:8087/api/v1/health

# Read / update routing config
curl.exe http://localhost:8087/api/v1/config
curl.exe -X PUT http://localhost:8087/api/v1/config `
  -H "Content-Type: application/json" `
  -d '{\"strategy\":\"HASH_MODULO\",\"replicationLagMs\":1500,\"readFromReplica\":true,\"readYourWritesEnabled\":false}'

# Create an order (routed to primary + async replication to replica-0)
curl.exe -X POST http://localhost:8087/api/v1/orders `
  -H "Content-Type: application/json" `
  -d '{\"orderId\":\"ORD-1001\",\"userId\":42,\"region\":\"US\",\"amount\":129.95,\"status\":\"PAID\"}'

# Targeted single-shard (or replica) lookup
curl.exe "http://localhost:8087/api/v1/orders/lookup?orderId=ORD-1001&userId=42&region=US"

# Scatter-gather query across all 3 shards in parallel
curl.exe "http://localhost:8087/api/v1/orders/scatter-gather?region=US&limit=20"

# Hot-shard skew experiment
curl.exe -X POST http://localhost:8087/api/v1/experiments/skew-test `
  -H "Content-Type: application/json" `
  -d '{\"count\":60,\"pattern\":\"HOT_USER_RANGE\"}'

# Replication lag & Read-Your-Own-Writes experiment
curl.exe -X POST http://localhost:8087/api/v1/experiments/replication-lag `
  -H "Content-Type: application/json" `
  -d '{\"userId\":9001,\"region\":\"EU\",\"amount\":75.50,\"lagMs\":600}'

# Overview & reset
curl.exe http://localhost:8087/api/v1/shards/overview
curl.exe -X POST http://localhost:8087/api/v1/shards/reset
```
