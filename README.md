# System Design Implementation Labs

A hands-on monorepo of self-contained, interactive system design labs. Each topic pairs a real backing infrastructure (Docker/Podman) with a **Spring Boot 3.5** backend and a **Next.js 16** interactive dashboard so you can observe trade-offs, failure modes, and live telemetry rather than just reading diagrams.

**Current Version:** `0.1.0` (see [`VERSION`](./VERSION) and [`CHANGELOG.md`](./CHANGELOG.md))

---

## Topic Roadmap

| # | Topic | Status | Stack | Guide |
|---|-------|--------|-------|-------|
| 01 | **Caching** (`01-caching`) | Ready | Next.js 16, Spring Boot 3.5, Redis 7.4, PostgreSQL 16 | [topics/01-caching/README.md](./topics/01-caching/README.md) |
| 02 | **Rate Limiting** (`02-rate-limiting`) | Planned | Token Bucket, Leaky Bucket, Sliding Window, Redis Lua | — |
| 03 | **Load Balancing** (`03-load-balancing`) | Planned | Round Robin, Least Connections, Weighted, Health Checks | — |
| 04 | **Consistent Hashing** (`04-consistent-hashing`) | Planned | Virtual Nodes, Ring Rebalancing, Hot Key Mitigation | — |
| 05 | **Message Queues** (`05-message-queues`) | Planned | Pub/Sub, Consumer Groups, Retries, DLQ, Idempotency | — |
| 06 | **Distributed Locking** (`06-distributed-locking`) | Planned | Lease Renewal, Fencing Tokens, Split-Brain Safety | — |
| 07 | **Database Sharding & Replication** (`07-sharding`) | Planned | Read Replicas, Replication Lag, Partitioning Keys | — |

---

## High-Level Architecture

Each lab under `topics/XX-topic-name/` is fully isolated with its own infrastructure, API server, and web UI:

```mermaid
flowchart LR
    Browser["Browser / Learner"]
    UI["Next.js 16 Dashboard\n(:3000)"]
    API["Spring Boot 3.5 API\n(:8080)"]
    Infra["Topic Backing Services\n(Redis / PostgreSQL / Queues)"]

    Browser --> UI
    UI -->|REST / JSON| API
    API --> Infra
```

See [`docs/architecture.md`](./docs/architecture.md) for monorepo conventions, folder layout rules for future topics, and SemVer versioning policy.

---

## Prerequisites

- **Container Runtime:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Podman](https://podman.io/) (with `docker-compose` standalone CLI)
- **Java:** JDK 21+ and Maven 3.9+ (or included `./mvnw`)
- **Node.js:** Node.js 20+ and **pnpm** (`corepack enable` or `npm i -g pnpm`)

> **Docker Desktop vs. Podman Compose:**
> All `docker-compose.yml` files use **fully qualified image names** (e.g., `docker.io/library/redis:7.4-alpine`) so they pull cleanly on both Docker Desktop and Podman.
> - On **Docker Desktop**: use `docker compose` (with a space)
> - On **Podman / standalone compose**: use `docker-compose` (with a hyphen)

---

## Quick Start (`01-caching`)

1. **Start infrastructure** (PostgreSQL 16 + Redis 7.4):
   ```bash
   cd topics/01-caching

   # Docker Desktop
   docker compose up -d

   # Podman / standalone docker-compose
   docker-compose up -d
   ```
   *(Optional)* Add `--profile ui` to launch **RedisInsight** on `http://localhost:5540`:
   ```bash
   docker-compose --profile ui up -d
   ```

2. **Start the Spring Boot backend** (in a new terminal):
   ```bash
   cd topics/01-caching/backend
   ./mvnw spring-boot:run
   ```
   The API starts on `http://localhost:8080`.

3. **Start the Next.js frontend** (in a new terminal):
   ```bash
   cd topics/01-caching/frontend
   pnpm install
   pnpm dev
   ```
   Open `http://localhost:3000` in your browser.

For the full walkthrough, caching strategy matrix, eviction policy experiments, and `curl` recipes, read the [01-caching Lab Guide](./topics/01-caching/README.md).
