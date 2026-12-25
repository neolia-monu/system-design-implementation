# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-12-26

### Added
- **Portal Typography, Concept Guides & Study Library (`apps/portal`, #6)**:
  - Loaded **`Inter`** and **`JetBrains Mono`** via `next/font/google` with an upgraded global typography scale (zero sub-12px classes, `14–16px` body/nav/controls, WCAG contrast lift).
  - Added live **`A / A+ / A++` Text Size Comfort toggle** (`Standard` `16px` / `Large` `17.5px` / `XL` `19px`, persisted in `localStorage`) in the sticky top command bar and Command Palette.
  - Added **3 tabs inside every Lab**: `Interactive Simulator`, **`Concept Guide & Interview Prep`** (deep-dive mental model, numbered request lifecycle, 35 rules of thumb, real-world case studies, When/When-Not decision grids, and 28 expandable senior interview Q&As across all 7 topics), and **`Readings & Videos`**.
  - Added global **Study Library** view featuring **32 curated resources** (26 verified `https://` links to MIT 6.824, Martin Kleppmann, ByteByteGo, Gaurav Sen, Hussein Nasser, Meta Memcache, Amazon Dynamo, Stripe, Cloudflare, Instagram, Redis/Resilience4j/RabbitMQ/PostgreSQL official docs, and Google SRE Book + 6 DDIA / System Design Interview book references) with search, Topic/Type/Difficulty filters, bookmarks, and read/watched tracking integrated into Mastery Progress.
  - Added **Featured Videos & Seminal Papers** strip to the Overview page and searchable featured resource jumps to the `Ctrl+K` Command Palette.

## [1.1.1] - 2026-12-25

### Fixed
- **Portal Cloud Links & Backend Connector (`apps/portal`, #5)**:
  - Removed hardcoded `http://localhost:300X` links from SSR/production HTML using runtime hostname detection (`isLocalHost` defaults to `false`).
  - Added real **`Lab Source & Guide (GitHub)`** links per lab (`topics/<id>`) and a top-bar **GitHub** repo link in `PortalShell.tsx`.
  - Added optional **Custom Backend URL** input (persisted per topic in `localStorage`) with explicit **`Probe Health`** button (`${base}/api/v1/health`).
  - Moved copyable Docker / Spring Boot / Next.js setup commands into a collapsible **"Run Full Docker + Spring Boot Stack Locally"** drawer with a **Bash (`&&`) / PowerShell (`;`)** syntax toggle.
  - Replaced bare `:8080 / :3000` badges on Overview cards and Lab headers with `Cloud Simulator` badges (`Local Ports` retained inside the Architecture Matrix) and updated the sidebar label to `v1.1.1 · 7 Studios`.

## [1.1.0] - 2026-12-25

### Added
- **Unified System Design Labs Portal (`apps/portal`, #1)**: Next.js `16.5.3` cloud-ready studio covering all 7 labs (`01-caching` through `07-sharding`) with zero backend required on Vercel:
  - 7 interactive client-side simulators (caching strategies/stampede/penetration, rate limiting & 2x boundary spike, load balancing & failover, circular consistent hashing ring, message queues/DLQ/idempotency, Redlock quorum & Kleppmann GC-pause split-brain, sharding/skew/replication lag & RYOW).
  - On-demand **Local Backend Connector** (probes `http://localhost:808X/api/v1/health` only when clicked, with copyable quick-start commands and standalone UI links).
  - Global **Command Palette** (`Ctrl+K` / `Cmd+K`) with fuzzy search and keyboard navigation.
  - Sortable/filterable **7-Topic Architecture Comparison Matrix**.
  - Cross-topic **21-Question Quiz Arena** (3 per topic) with domain filters, instant explanations, score breakdown, and retry mode.
  - `localStorage` **Mastery Progress Bar** with JSON export/import.
- **`01-caching` UX Upgrades (#2)**:
  - `Ctrl+K` / `Cmd+K` Command Palette modal with fuzzy search across tabs, cache controls, presets, and exports.
  - Keyboard shortcuts (`1`–`4` to switch tabs, ignored while typing in inputs/modals).
  - 4 one-click Scenario Presets (*High-Read E-Commerce*, *Write-Heavy Inventory*, *Thundering Herd Shield*, *Penetration Guard*).
  - Configurable Telemetry Polling Controls (`1s` / `2s` / `5s` / `Paused`).
  - Telemetry report export in **JSON** and **Markdown**.
  - RedisInsight (`http://localhost:5540`) quick link in the header and command palette.
- **GitHub Actions CI (`.github/workflows/ci.yml`, #4)**: Automated pipeline running `apps/portal` typecheck + production build and Maven unit tests across all 7 Spring Boot `4.2.1` backends.

### Fixed
- **UI Polish (#3)**:
  - `03-load-balancing` (`TopologyDiagram.tsx`): widened the `SPRING CLOUD LOAD BALANCER` SVG box so `localhost:8083 • Auto-failover retry (max 3)` renders with clean padding.
  - `06-distributed-locking` (`LabsTab.tsx`): rendered quorum rollback entries with a distinct `ROLLED BACK` badge instead of `GRANTED`.

## [1.0.0] - 2026-12-20

### Added
- **6 New Complete Interactive System Design Labs** (all built on **Spring Boot `4.2.1`**, Java 21, Jackson 3, **Spring Cloud `2026.0.1`** BOM, and **Next.js `16.5.3`**, React `19.3.1`, Tailwind CSS `4.3.5`, live-verified end-to-end):
  - **`02-rate-limiting`** (Backend `:8082`, Frontend `:3002`, Redis `:6382`): 5 atomic Redis Lua scripts (`TOKEN_BUCKET`, `LEAKY_BUCKET`, `FIXED_WINDOW`, `SLIDING_WINDOW_LOG`, `SLIDING_WINDOW_COUNTER`), real `X-RateLimit-*` / `Retry-After` headers, Fixed Window 2x boundary spike attack lab, 5-algorithm comparison, Lua script inspector, checklist, and 10-question quiz.
  - **`03-load-balancing`** (Backend `:8083`, Frontend `:3003`, Redis `:6383`, Nginx `9001–9003`): Live HTTP proxying to 3 real Nginx containers, 5 algorithms (`ROUND_ROBIN`, `WEIGHTED_ROUND_ROBIN`, `LEAST_CONNECTIONS`, `IP_HASH`, `SPRING_CLOUD_LB` with `spring-cloud-starter-loadbalancer` + `spring-cloud-starter-circuitbreaker-resilience4j`), active health checks, failover/circuit-breaker lab, distribution charts, checklist, and 10-question quiz.
  - **`04-consistent-hashing`** (Backend `:8084`, Frontend `:3004`, 4 Redis shards `6384–6387`): Interactive circular SVG hash ring with virtual nodes, live shard join/leave with physical key migration across real Redis containers, Consistent Hashing vs Modulo rebalance lab, vnode sweep, hot-key simulator, checklist, and 10-question quiz.
  - **`05-message-queues`** (Backend `:8085`, Frontend `:3005`, RabbitMQ `5672`/`15672`, PostgreSQL `:5435`): Real AMQP 0-9-1 pipelines using `spring-boot-starter-rabbitmq` + Resilience4j circuit breaker, competing consumers, exponential retries + DLQ inspection/replay, Pub/Sub fanout, Postgres-backed idempotency deduplication, backpressure burst lab, checklist, and 10-question quiz.
  - **`06-distributed-locking`** (Backend `:8086`, Frontend `:3006`, 3 Redis lock nodes `6391–6393`, PostgreSQL `:5436`): Single-node vs Redlock quorum (`>=2/3`) lock manager, compare-and-delete owner safety, monotonic fencing tokens (`409` stale write rejection), network partition toggles, Kleppmann GC-pause split-brain simulator, contention race lab, checklist, and 10-question quiz.
  - **`07-sharding`** (Backend `:8087`, Frontend `:3007`, 3 PostgreSQL shards `5440–5442`, replica `:5443`): `HASH_MODULO`, `RANGE_BASED`, and `GEO_DIRECTORY` shard routers, targeted single-shard lookup vs parallel scatter-gather, async replication lag simulator, Read-Your-Own-Writes (RYOW) consistency guard, hot-shard skew tests, checklist, and 10-question quiz.
- Complete **7-Topic Port Allocation Table** and Spring Boot `4.2.x` / Spring Cloud `2026.0.x` / Jackson 3 standards in `README.md` and `docs/architecture.md`.
- Favicon (`src/app/icon.svg`) added across all 7 Next.js labs (eliminating `/favicon.ico` 404s).

### Changed
- **Upgraded `01-caching`** to **Spring Boot `4.2.1`** with **`spring-cloud-dependencies:2026.0.1`** BOM and migrated **Jackson 2 -> Jackson 3** (`tools.jackson.*`, native ISO-8601 `java.time.*` serialization, removed `jackson-datatype-jsr310`).
- Updated `01-caching` backend docs and frontend icon; re-verified live end-to-end against PostgreSQL 16, Redis 7.4, and Next.js `16.5.3`.

### Fixed
- **Jackson 3 startup crash (`01-caching`)**: Removed `spring.jackson.serialization.write-dates-as-timestamps` (enum constant removed in Jackson 3) and redundant explicit `hibernate.dialect` in Hibernate 7.4.
- **Spring Boot `4.2.1` AMQP starter naming (`05-message-queues`)**: Standardized on `spring-boot-starter-rabbitmq` for AMQP 0-9-1 auto-configuration.
- **Redlock quorum bean wiring (`06-distributed-locking`)**: Added explicit `@Qualifier("redisConnectionFactory1/2/3")` and `@Qualifier("redisTemplate1/2/3")` in `RedisClusterConfig.java` so all 3 `RedisLockNodeClient` instances target distinct Redis containers (`6391–6393`) instead of injecting the `@Primary` bean (`redis-1`).

## [0.1.0] - 2026-12-20

### Added
- Initial monorepo layout (`docs/`, `topics/`, `VERSION`, `CHANGELOG.md`, `README.md`, `.gitignore`).
- Monorepo architecture, conventions, and versioning guide in `docs/architecture.md`.
- **Topic `01-caching` — Interactive Caching Strategies Lab**:
  - Docker/Podman infrastructure (`topics/01-caching/docker-compose.yml`) with PostgreSQL 16 (`sd-caching-postgres`), Redis 7.4 (`sd-caching-redis`), and optional RedisInsight UI (`--profile ui`).
  - Idempotent PostgreSQL schema and seed script (`topics/01-caching/infra/postgres/init.sql`) with 15 realistic system-design catalog products.
  - Educational Redis configuration (`topics/01-caching/infra/redis/redis.conf`) preconfigured with `maxmemory 64mb`, `maxmemory-policy allkeys-lru`, keyspace expiry notifications (`Ex`), and pure-cache mode (`appendonly no`).
  - Spring Boot backend implementing `CACHE_ASIDE`, `READ_THROUGH`, `WRITE_THROUGH`, `WRITE_BEHIND`, and `WRITE_AROUND` strategies, eviction policy controls, failure mode simulations (Stampede, Penetration, Avalanche), and live metrics.
  - Next.js 16 interactive frontend dashboard for experimenting with caching strategies, visualizing cache hits/misses/latency, triggering failure modes, and inspecting Redis state.
  - Comprehensive technical guide and hands-on lab walkthrough in `topics/01-caching/README.md`.
