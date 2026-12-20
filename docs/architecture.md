# Monorepo Architecture & Engineering Conventions

This document defines how topics are structured, versioned, and maintained in the `system-design-implementation` monorepo.

---

## 1. Repository Layout

```text
system-design-implementation/
├── VERSION                  # Single-line SemVer version (e.g. 0.1.0)
├── CHANGELOG.md             # Keep a Changelog history
├── README.md                # Monorepo overview, roadmap, quick start
├── .gitignore               # Shared ignores for Java, Node/Next.js, IDEs, OS
├── docs/
│   └── architecture.md      # This document
└── topics/
    └── XX-topic-name/       # Zero-padded two-digit topic prefix
        ├── docker-compose.yml
        ├── README.md        # Topic deep dive, architecture, lab walkthrough
        ├── infra/           # Container configs, init SQL, broker configs
        │   ├── postgres/
        │   └── redis/
        ├── backend/         # Spring Boot 3.x (Java 21+, Maven)
        └── frontend/        # Next.js (App Router, TypeScript, pnpm)
```

### Isolation Rule
Each topic under `topics/XX-topic-name/` must be runnable **independently**:
- No cross-topic imports between `backend/` or `frontend/` folders.
- Every topic carries its own `docker-compose.yml` with unique container names prefixed by `sd-<short-topic>-` (e.g., `sd-caching-postgres`, `sd-caching-redis`) so labs do not collide.
- Each topic documents its exposed ports and how to tear down cleanly (`docker-compose down -v`).

---

## 2. Container & Compose Standards

To support both **Docker Desktop** and **Podman** across Windows, macOS, and Linux:

1. **Always use fully qualified image names:**
   - Good: `docker.io/library/postgres:16-alpine`, `docker.io/library/redis:7.4-alpine`
   - Avoid: `postgres:16-alpine` (fails on Podman without unqualified-search registries configured)
2. **Health checks on every core service:** Use native probes (`pg_isready`, `redis-cli ping`, etc.) so readiness is deterministic.
3. **Optional tooling behind Compose profiles:** Auxiliary GUIs (such as RedisInsight) belong under `profiles: ["ui"]` so the default `up -d` stays fast and lightweight.
4. **Idempotent initialization:** Database init scripts must use `CREATE TABLE IF NOT EXISTS` and `INSERT ... ON CONFLICT ... DO NOTHING` so restarts or re-runs remain safe.
5. **Named volumes for persistence** and read-only (`:ro`) bind mounts for static configuration files.

---

## 3. Backend Standards (`topics/XX/backend/`)

- **Runtime:** Java 21+ with Spring Boot 3.5+ and Maven (`pom.xml`).
- **API versioning:** Prefix REST endpoints with `/api/v1/...`.
- **Observability:** Expose clear, structured telemetry endpoints (hit/miss counters, latency histograms, strategy state) so the frontend can visualize real behavior instead of mock data.
- **CORS:** Explicitly allow `http://localhost:3000` during local development.
- **Configuration:** Externalize connection strings and tunables via `application.yml` with environment variable overrides and sensible local defaults.

---

## 4. Frontend Standards (`topics/XX/frontend/`)

- **Stack:** Next.js 16 (App Router), TypeScript, **pnpm** for package management.
- **Design goal:** Interactive control panels that let learners switch algorithms/strategies live, inject failures, inspect backing store state, and compare latency/throughput metrics side by side.
- **API base URL:** Configured via `NEXT_PUBLIC_API_BASE_URL` (defaulting to `http://localhost:8080/api/v1`).

---

## 5. Versioning Policy (SemVer)

This repository follows [Semantic Versioning 2.0.0](https://semver.org/):

- **MAJOR (`X.0.0`)**: Breaking restructuring of the monorepo layout, shared conventions, or major multi-topic milestones.
- **MINOR (`0.X.0`)**: New completed topic lab or significant new interactive capabilities/failure modes added to an existing topic.
- **PATCH (`0.0.X`)**: Bug fixes, dependency updates, documentation clarifications, or small UI/config refinements.

### Release Checklist
1. Update `VERSION` with the new SemVer string.
2. Add a dated entry to `CHANGELOG.md` following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
3. Verify all affected Docker services, backend builds/tests, and frontend builds pass.
4. Commit and create an annotated Git tag matching `v<VERSION>` (e.g., `git tag -a v0.1.0 -m "Release v0.1.0"`).

---

## 6. Adding a New Topic

1. Create `topics/XX-topic-name/` with the next sequential two-digit prefix.
2. Add `docker-compose.yml` and `infra/` assets with fully qualified images and health checks.
3. Implement `backend/` and `frontend/` following the standards above.
4. Write `topics/XX-topic-name/README.md` with architecture diagram, concepts/trade-offs, hands-on walkthrough, `curl` examples, and troubleshooting.
5. Update the roadmap table in the root `README.md`, bump `VERSION`, and record the addition in `CHANGELOG.md`.
