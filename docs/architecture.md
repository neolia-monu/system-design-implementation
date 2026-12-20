# Monorepo Architecture & Engineering Conventions

This document defines how topics are structured, versioned, and maintained in the `system-design-implementation` monorepo.

---

## 1. Repository Layout

```text
system-design-implementation/
├── VERSION                  # Single-line SemVer version (e.g. 1.0.0)
├── CHANGELOG.md             # Keep a Changelog history
├── README.md                # Monorepo overview, roadmap, port table, quick start
├── .gitignore               # Shared ignores for Java, Node/Next.js, IDEs, OS
├── docs/
│   └── architecture.md      # This document
└── topics/
    └── XX-topic-name/       # Zero-padded two-digit topic prefix
        ├── docker-compose.yml
        ├── README.md        # Topic deep dive, architecture, lab walkthrough
        ├── infra/           # Container configs, init SQL, Nginx/Redis configs
        ├── backend/         # Spring Boot 4.2.x (Java 21+, Maven, Jackson 3)
        └── frontend/        # Next.js 16.x (App Router, TypeScript, pnpm)
```

### Isolation Rule
Each topic under `topics/XX-topic-name/` must be runnable **independently**:
- No cross-topic imports between `backend/` or `frontend/` folders.
- Every topic carries its own `docker-compose.yml` with unique container names prefixed by `sd-<short-topic>-` (e.g., `sd-caching-postgres`, `sd-rl-redis`, `sd-lb-node-1`, `sd-ch-shard-1`, `sd-mq-rabbitmq`, `sd-dl-redis-1`, `sd-sh-shard-0`) so labs never collide.
- Each topic documents its exposed ports and how to tear down cleanly (`docker-compose down` or `docker-compose down -v`).

---

## 2. Port Allocation Table

| Topic | Backend API | Frontend UI | Container Names & Host Ports |
|-------|-------------|-------------|------------------------------|
| `01-caching` | `8080` | `3000` | `sd-caching-postgres` (`5432`), `sd-caching-redis` (`6379`), `sd-caching-redisinsight` (`5540`, profile `ui`) |
| `02-rate-limiting` | `8082` | `3002` | `sd-rl-redis` (`6382`) |
| `03-load-balancing` | `8083` | `3003` | `sd-lb-redis` (`6383`), `sd-lb-node-1` (`9001`), `sd-lb-node-2` (`9002`), `sd-lb-node-3` (`9003`) |
| `04-consistent-hashing` | `8084` | `3004` | `sd-ch-shard-1` (`6384`), `sd-ch-shard-2` (`6385`), `sd-ch-shard-3` (`6386`), `sd-ch-shard-4` (`6387`) |
| `05-message-queues` | `8085` | `3005` | `sd-mq-rabbitmq` (`5672` / `15672`), `sd-mq-postgres` (`5435`) |
| `06-distributed-locking` | `8086` | `3006` | `sd-dl-redis-1` (`6391`), `sd-dl-redis-2` (`6392`), `sd-dl-redis-3` (`6393`), `sd-dl-postgres` (`5436`) |
| `07-sharding` | `8087` | `3007` | `sd-sh-shard-0` (`5440`), `sd-sh-shard-1` (`5441`), `sd-sh-shard-2` (`5442`), `sd-sh-replica-0` (`5443`) |

---

## 3. Container & Compose Standards

To support both **Docker Desktop** and **Podman** across Windows, macOS, and Linux:

1. **Always use fully qualified image names:**
   - Good: `docker.io/library/postgres:16-alpine`, `docker.io/library/redis:7.4-alpine`, `docker.io/library/nginx:1.27-alpine`
   - Avoid: `postgres:16-alpine` (fails on Podman without unqualified-search registries configured)
2. **Health checks on every core service:** Use native probes (`pg_isready`, `redis-cli ping`, `wget -q --spider`, `rabbitmq-diagnostics ping`) so readiness is deterministic.
3. **Optional tooling behind Compose profiles:** Auxiliary GUIs (such as RedisInsight) belong under `profiles: ["ui"]` so the default `up -d` stays fast and lightweight.
4. **Idempotent initialization:** Database init scripts must use `CREATE TABLE IF NOT EXISTS` and `INSERT ... ON CONFLICT ... DO NOTHING` so restarts or re-runs remain safe.
5. **Named volumes for persistence** and read-only (`:ro`) bind mounts for static configuration files.

---

## 4. Backend Standards (`topics/XX/backend/`)

- **Runtime:** Java **21+** with **Spring Boot `4.2.x`** (`spring-boot-starter-parent:4.2.1`) and Maven 3.9+.
- **Spring Cloud BOM:** Import **`org.springframework.cloud:spring-cloud-dependencies:2026.0.x`** (`<type>pom</type><scope>import</scope>`) in `<dependencyManagement>` across all topics for consistent dependency alignment (`spring-cloud-starter-loadbalancer`, `spring-cloud-starter-circuitbreaker-resilience4j`, etc.).
- **Jackson 3 (`tools.jackson.*`) conventions:**
  - Use `tools.jackson.databind.ObjectMapper`, `tools.jackson.databind.json.JsonMapper`, `tools.jackson.core.type.TypeReference`, and `tools.jackson.core.JacksonException`.
  - Keep annotations (`@JsonProperty`, etc.) in `com.fasterxml.jackson.annotation.*`.
  - Do **not** add `jackson-datatype-jsr310` (`java.time.*` ISO-8601 serialization is built into Jackson 3).
  - Do **not** set `spring.jackson.serialization.write-dates-as-timestamps` in `application.yml` (the enum constant was removed in Jackson 3 and fails application startup).
  - Instantiate standalone mappers in unit tests with `JsonMapper.builder().build()`.
- **Messaging & JPA notes (Boot 4.2 / Hibernate 7.4):**
  - Use **`spring-boot-starter-rabbitmq`** for AMQP 0-9-1 integrations (e.g., `05-message-queues`).
  - Omit explicit `hibernate.dialect: PostgreSQLDialect` — Hibernate 7.4 auto-detects PostgreSQL cleanly.
- **Multi-bean injection safety:** Whenever declaring multiple beans of the same type (e.g., multiple Redis connection factories/templates in `06-distributed-locking`), always annotate dependent parameters with explicit `@Qualifier(...)` so `@Primary` does not accidentally route all clients to the first node.
- **API versioning:** Prefix REST endpoints with `/api/v1/...`.
- **Observability:** Expose structured telemetry endpoints (counters, latency series, command/event logs) so frontends visualize real runtime behavior instead of mock data.
- **CORS:** Explicitly allow the topic's local frontend origins (`http://localhost:<ui-port>` and `http://127.0.0.1:<ui-port>`).
- **Configuration:** Externalize connection strings and tunables via `application.yml` with environment variable overrides and sensible local defaults.

---

## 5. Frontend Standards (`topics/XX/frontend/`)

- **Stack:** Next.js **`16.5.x`** (App Router), React **`19.3.x`**, TypeScript, Tailwind CSS **`4.3.x`**, `lucide-react`, **pnpm**.
- **Design goal:** Consistent dark-mode observability dashboard with sticky health header, 5 KPI cards, 4 structured tabs (interactive playground with inline SVG topology/visualizer, live backing-store inspector & console, failure/stress/benchmark labs, and persisted checklist + 10-question trivia quiz).
- **Assets:** Include `src/app/icon.svg` in every topic so browsers never trigger `/favicon.ico` 404s.
- **API base URL:** Configured via `NEXT_PUBLIC_API_URL` (with `.env.example` committed and defaulting to `http://localhost:<api-port>/api/v1`).

---

## 6. Versioning Policy (SemVer)

This repository follows [Semantic Versioning 2.0.0](https://semver.org/):

- **MAJOR (`X.0.0`)**: Breaking restructuring of the monorepo layout, shared platform upgrades, or major multi-topic milestones (e.g., `v1.0.0` completing all 7 labs on Spring Boot `4.2.1` + Spring Cloud `2026.0.1`).
- **MINOR (`0.X.0`)**: New completed topic lab or significant new interactive capabilities/failure modes added to an existing topic.
- **PATCH (`0.0.X`)**: Bug fixes, dependency updates, documentation clarifications, or small UI/config refinements.

### Release Checklist
1. Update `VERSION` with the new SemVer string.
2. Add a dated entry to `CHANGELOG.md` following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
3. Verify all affected Docker services, backend builds/tests, and frontend builds pass.
4. Commit and create an annotated Git tag matching `v<VERSION>` (e.g., `git tag -a v1.0.0 -m "Release v1.0.0"`).

---

## 7. Adding a New Topic

1. Create `topics/XX-topic-name/` with the next sequential two-digit prefix and assign unused ports in the Port Allocation Table.
2. Add `docker-compose.yml` and `infra/` assets with fully qualified `docker.io/` images and health checks.
3. Implement `backend/` and `frontend/` following Sections 4 and 5 above.
4. Write `topics/XX-topic-name/README.md` with architecture diagram, concepts/trade-offs, hands-on walkthrough, `curl` examples, and troubleshooting.
5. Update the roadmap and port tables in the root `README.md` and `docs/architecture.md`, bump `VERSION`, and record the addition in `CHANGELOG.md`.
