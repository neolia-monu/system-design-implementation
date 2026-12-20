# 02 — Distributed Rate Limiting Lab

An interactive system design laboratory demonstrating **distributed rate limiting** using **Spring Boot 4.2**, **Redis 7.4 atomic Lua scripts**, and a **Next.js 16 telemetry dashboard**.

## Architecture

```text
+-----------------------+     HTTP JSON + 429 headers     +---------------------------+
|  Next.js Dashboard    | ------------------------------> |  Spring Boot 4.2 API      |
|  localhost:3002       |   X-RateLimit-* / Retry-After   |  localhost:8082           |
+-----------------------+                                 +-------------+-------------+
                                                                        |
                                                                 EVALSHA (atomic)
                                                                        |
                                                                        v
                                                          +---------------------------+
                                                          |  Redis 7.4 (volatile-ttl) |
                                                          |  localhost:6382 -> 6379   |
                                                          |  5 Lua scripts            |
                                                          +---------------------------+
```

- All five algorithms execute **atomically inside Redis** via `EVALSHA`, preventing check-then-act race conditions across multiple API instances.
- Keys use Redis Cluster hash tags (`rl:<algo>:{<strategy>:<identity>}`) so multi-key algorithms (like Sliding Window Counter) co-locate on the same shard.
- Failure behavior is configurable via **Fail-Open** (favor availability when Redis is unreachable) vs **Fail-Closed** (enforce protection with HTTP `429`).

## Algorithm Trade-Offs

| Algorithm | Redis Data Type | Time | Space | Boundary Safe | Best For | Key Trade-Off |
| --- | --- | --- | --- | --- | --- | --- |
| **Token Bucket** | `HASH` | `O(1)` | `O(1)` | Yes | Bursty APIs (AWS, Stripe style) | Allows controlled bursts up to capacity while keeping average rate |
| **Leaky Bucket** | `HASH` | `O(1)` | `O(1)` | Yes | Protecting fragile downstream DBs | Drains at a constant rate; bursts fill the bucket quickly |
| **Fixed Window** | `STRING` | `O(1)` | `O(1)` | **No** | Ultra-simple coarse quotas | Vulnerable to **2x boundary spike** attacks |
| **Sliding Window Log** | `ZSET` | `O(log N + M)` | `O(limit)` | Yes | Strict compliance / exact rolling limits | Higher memory cost at large limits |
| **Sliding Window Counter** | `STRING × 2` | `O(1)` | `O(1)` | Yes | High-scale gateways (Cloudflare style) | Weighted approximation assumes uniform prior window traffic |

## The Fixed-Window 2x Boundary Spike Attack

Suppose the limit is **5 requests per 10 seconds** with discrete aligned windows `[0s, 10s)` and `[10s, 20s)`:

1. At `t = 9.9s`, a client sends **5 requests** -> all 5 are allowed (`5/5` used in window 0).
2. At `t = 10.1s`, the window counter resets to `0` -> the client sends **5 more requests** -> all 5 are allowed (`5/5` used in window 1).
3. Within **200ms**, **10 requests (2x the limit)** passed through!

Use the **Stress & Boundary Attack Labs** tab in the dashboard (or `POST /api/v1/experiments/boundary-attack`) to watch Fixed Window admit `2x` while Sliding Window Log strictly enforces `1x`.

## Ports

| Service | Host Port |
| --- | --- |
| Frontend (Next.js) | `3002` |
| Backend (Spring Boot) | `8082` |
| Redis 7.4 | `6382` (container `6379`) |

## Quick Start

### 1. Start Redis
```powershell
cd topics/02-rate-limiting
docker compose up -d
```

### 2. Start Backend (`8082`)
```powershell
cd topics/02-rate-limiting/backend
mvn spring-boot:run
```

### 3. Start Frontend (`3002`)
```powershell
cd topics/02-rate-limiting/frontend
pnpm install
pnpm dev
```

Open `http://localhost:3002`.

## Useful `curl` Recipes

```powershell
# Health check
curl.exe -s http://localhost:8082/api/v1/health

# Read / update limiter config
curl.exe -s http://localhost:8082/api/v1/config
curl.exe -s -X PUT http://localhost:8082/api/v1/config -H "Content-Type: application/json" -d '{\"enabled\":true,\"algorithm\":\"TOKEN_BUCKET\",\"capacity\":10,\"windowSeconds\":10,\"refillRatePerSecond\":2.0,\"keyStrategy\":\"CLIENT_ID\",\"failOpen\":true}'

# Send a single request (inspect HTTP 200/429 and X-RateLimit-* headers)
curl.exe -i -X POST http://localhost:8082/api/v1/requests/send -H "Content-Type: application/json" -d '{\"clientId\":\"demo-user\",\"cost\":1}'

# Run a burst experiment
curl.exe -s -X POST http://localhost:8082/api/v1/experiments/burst -H "Content-Type: application/json" -d '{\"count\":15,\"clientId\":\"burst-demo\"}'

# Trigger the Fixed-Window 2x Boundary Spike Attack
curl.exe -s -X POST http://localhost:8082/api/v1/experiments/boundary-attack -H "Content-Type: application/json" -d '{\"limit\":5,\"windowSeconds\":10}'

# Compare all 5 algorithms side by side
curl.exe -s -X POST http://localhost:8082/api/v1/experiments/compare -H "Content-Type: application/json" -d '{\"burstCount\":20,\"limit\":8,\"windowSeconds\":10}'

# Inspect Redis keys, Lua scripts, and metrics
curl.exe -s http://localhost:8082/api/v1/redis/keys
curl.exe -s http://localhost:8082/api/v1/redis/scripts
curl.exe -s http://localhost:8082/api/v1/metrics

# Flush Redis lab keys & reset metrics
curl.exe -s -X POST http://localhost:8082/api/v1/redis/flush
curl.exe -s -X POST http://localhost:8082/api/v1/metrics/reset
```

## Redis Configuration Highlights

`infra/redis/redis.conf` caps memory at `64mb` with `maxmemory-policy volatile-ttl` so keys with the shortest TTL are reclaimed first under pressure, enables expired keyspace events (`notify-keyspace-events Ex`), and disables persistence for crisp ephemeral lab resets.
