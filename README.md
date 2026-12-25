# System Design Implementation Labs

A hands-on monorepo of **7 self-contained, interactive system design labs**. Every topic pairs real backing infrastructure (Docker/Podman) with a **Spring Boot `4.2.1`** backend (Java 21, Jackson 3, **Spring Cloud `2026.0.1`** BOM) and a **Next.js `16.5.3`** (React 19, Tailwind CSS 4) telemetry dashboard so you can observe real algorithms, trade-offs, failure modes, and live metrics rather than just reading diagrams.

**Live Portal:** [**https://system-design-implementation.vercel.app**](https://system-design-implementation.vercel.app) [![Live on Vercel](https://img.shields.io/badge/Live_Demo-Vercel-000000?logo=vercel&logoColor=white)](https://system-design-implementation.vercel.app)  
**Current Version:** `1.2.0` (see [`VERSION`](./VERSION) and [`CHANGELOG.md`](./CHANGELOG.md)) · **CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)

---

## Unified Cloud Portal (`apps/portal`)

Want to explore all 7 labs immediately in the browser without starting Docker or Java? Visit the live deployment at [**https://system-design-implementation.vercel.app**](https://system-design-implementation.vercel.app) or run the unified **System Design Labs Portal** (`apps/portal`) locally:

```bash
cd apps/portal
pnpm install
pnpm dev
```

Open **`http://localhost:3010`** for zero-backend interactive simulators across all 7 topics, **Concept Guides & Senior Interview Q&A** (28 Q&As + 35 rules of thumb), a curated **32-item Readings & Videos Study Library** (bookmarks & read/watched tracking), a live **`A / A+ / A++` text-size comfort toggle**, an interactive Architecture Comparison Matrix, a `Ctrl+K` / `Cmd+K` Command Palette, a 21-question Quiz Arena, `localStorage` mastery progress (with JSON export/import), and an on-demand **Custom Backend URL Connector**.

> **Automated CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `apps/portal` typechecking and production builds alongside Maven unit tests across all 7 Spring Boot `4.2.1` backends on every push and pull request.

---

## Topic Roadmap (All 7 Labs Ready)

| # | Topic | Status | Core Highlights | Guide |
|---|-------|--------|-----------------|-------|
| 01 | **Caching** (`01-caching`) | **Ready** | 5 caching strategies, Redis eviction policies, Stampede / Penetration / Avalanche labs | [topics/01-caching/README.md](./topics/01-caching/README.md) |
| 02 | **Rate Limiting** (`02-rate-limiting`) | **Ready** | 5 atomic Redis Lua scripts, `X-RateLimit-*` headers, Fixed-Window 2x boundary spike lab | [topics/02-rate-limiting/README.md](./topics/02-rate-limiting/README.md) |
| 03 | **Load Balancing** (`03-load-balancing`) | **Ready** | 3 real Nginx nodes, 5 algorithms, Spring Cloud LoadBalancer + Resilience4j circuit breaker | [topics/03-load-balancing/README.md](./topics/03-load-balancing/README.md) |
| 04 | **Consistent Hashing** (`04-consistent-hashing`) | **Ready** | Circular SVG hash ring, virtual nodes, 4 live Redis shards with physical key migration | [topics/04-consistent-hashing/README.md](./topics/04-consistent-hashing/README.md) |
| 05 | **Message Queues** (`05-message-queues`) | **Ready** | RabbitMQ competing consumers, retries/DLQ replay, Pub/Sub fanout, idempotency ledger | [topics/05-message-queues/README.md](./topics/05-message-queues/README.md) |
| 06 | **Distributed Locking** (`06-distributed-locking`) | **Ready** | 3-node Redlock quorum (`>=2/3`), fencing tokens (`409`), Kleppmann GC-pause split-brain lab | [topics/06-distributed-locking/README.md](./topics/06-distributed-locking/README.md) |
| 07 | **Database Sharding & Replication** (`07-sharding`) | **Ready** | 3 PostgreSQL shards + replica, Hash/Range/Geo routing, scatter-gather, lag & RYOW guard | [topics/07-sharding/README.md](./topics/07-sharding/README.md) |

---

## Port Allocation Table

Every lab uses dedicated, non-overlapping host ports so multiple labs stay isolated and predictable:

| Topic | Backend API | Frontend UI | Backing Container Host Ports |
|-------|-------------|-------------|------------------------------|
| `01-caching` | `8080` | `3000` | Postgres `5432`, Redis `6379`, RedisInsight `5540` *(profile `ui`)* |
| `02-rate-limiting` | `8082` | `3002` | Redis `6382` |
| `03-load-balancing` | `8083` | `3003` | Redis `6383`, Nginx nodes `9001`, `9002`, `9003` |
| `04-consistent-hashing` | `8084` | `3004` | Redis shards `6384`, `6385`, `6386`, `6387` |
| `05-message-queues` | `8085` | `3005` | RabbitMQ AMQP `5672` / Management UI `15672`, Postgres `5435` |
| `06-distributed-locking` | `8086` | `3006` | Redis lock nodes `6391`, `6392`, `6393`, Postgres `5436` |
| `07-sharding` | `8087` | `3007` | Postgres shards `5440`, `5441`, `5442`, Replica `5443` |

---

## Shared Technology Stack

- **Backend:** Spring Boot **`4.2.1`**, Java **21**, Maven 3.9+, **Jackson 3** (`tools.jackson.*`, native ISO-8601 `java.time.*` serialization)
- **Spring Cloud `2026.0.1` BOM** imported across the monorepo (`org.springframework.cloud:spring-cloud-dependencies:2026.0.1`):
  - `03-load-balancing`: `spring-cloud-starter-loadbalancer` + `spring-cloud-starter-circuitbreaker-resilience4j`
  - `05-message-queues`: `spring-cloud-starter-circuitbreaker-resilience4j` (with `spring-boot-starter-rabbitmq` for AMQP 0-9-1)
- **Frontend:** Next.js **`16.5.3`** (App Router, TypeScript), React **`19.3.1`**, Tailwind CSS **`4.3.5`**, `lucide-react`, **pnpm**, custom inline SVG diagrams/charts, and `src/app/icon.svg`
- **Infrastructure:** PostgreSQL 16, Redis 7.4, Nginx 1.27, RabbitMQ (all via fully qualified `docker.io/` image names for Docker Desktop & Podman compatibility)

---

## High-Level Architecture

Each lab under `topics/XX-topic-name/` is fully isolated with its own infrastructure, API server, and web UI:

```mermaid
flowchart LR
    Browser["Browser / Learner"]
    UI["Next.js 16 Dashboard\n(:3000, :3002–:3007)"]
    API["Spring Boot 4.2.1 API\n(:8080, :8082–:8087)"]
    Infra["Topic Backing Services\n(Redis / Postgres / Nginx / RabbitMQ)"]

    Browser --> UI
    UI -->|REST / JSON + Polling| API
    API --> Infra
```

See [`docs/architecture.md`](./docs/architecture.md) for monorepo conventions, folder layout rules, backend/frontend standards, and SemVer versioning policy.

---

## Prerequisites

- **Container Runtime:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Podman](https://podman.io/) (with `docker-compose` standalone CLI)
- **Java:** JDK 21+ and Maven 3.9+ (or `./mvnw` where present)
- **Node.js:** Node.js 20+ and **pnpm** (`corepack enable` or `npm i -g pnpm`)

> **Docker Desktop vs. Podman Compose:**
> All `docker-compose.yml` files use **fully qualified image names** (e.g., `docker.io/library/redis:7.4-alpine`) so they pull cleanly on both Docker Desktop and Podman.
> - On **Docker Desktop**: use `docker compose` (with a space)
> - On **Podman / standalone compose**: use `docker-compose` (with a hyphen)

> **Windows PowerShell note:** Use `pnpm` instead of bare `npm`/`npx` if script execution policy blocks `npm.ps1`.

---

## Quick Start (Any Topic)

Replace `<topic-dir>` with any folder from the table above (for example, `01-caching`, `03-load-balancing`, or `07-sharding`):

1. **Start infrastructure:**
   ```bash
   cd topics/<topic-dir>

   # Docker Desktop
   docker compose up -d

   # Podman / standalone docker-compose
   docker-compose up -d
   ```
   *(Optional on `01-caching`)* Add `--profile ui` to launch **RedisInsight** on `http://localhost:5540`.

2. **Start the Spring Boot backend** (in a new terminal):
   ```bash
   cd topics/<topic-dir>/backend
   mvn spring-boot:run
   ```

3. **Start the Next.js frontend** (in a new terminal):
   ```bash
   cd topics/<topic-dir>/frontend
   pnpm install
   pnpm dev
   ```

4. **Tear down cleanly** when finished experimenting (especially helpful to keep Docker/Podman RAM lean):
   ```bash
   cd topics/<topic-dir>
   docker-compose down
   ```

Open the corresponding frontend port (`http://localhost:3000` for `01-caching`, or `3002–3007` for `02–07`) and follow that topic's `README.md` for deep-dive guides, failure mode experiments, and `curl` recipes.
