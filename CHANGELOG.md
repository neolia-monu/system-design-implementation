# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-20

### Added
- Initial monorepo layout (`docs/`, `topics/`, `VERSION`, `CHANGELOG.md`, `README.md`, `.gitignore`).
- Monorepo architecture, conventions, and versioning guide in `docs/architecture.md`.
- **Topic `01-caching` — Interactive Caching Strategies Lab**:
  - Docker/Podman infrastructure (`topics/01-caching/docker-compose.yml`) with PostgreSQL 16 (`sd-caching-postgres`), Redis 7.4 (`sd-caching-redis`), and optional RedisInsight UI (`--profile ui`).
  - Idempotent PostgreSQL schema and seed script (`topics/01-caching/infra/postgres/init.sql`) with 15 realistic system-design catalog products.
  - Educational Redis configuration (`topics/01-caching/infra/redis/redis.conf`) preconfigured with `maxmemory 64mb`, `maxmemory-policy allkeys-lru`, keyspace expiry notifications (`Ex`), and pure-cache mode (`appendonly no`).
  - Spring Boot 3.5 backend implementing `CACHE_ASIDE`, `READ_THROUGH`, `WRITE_THROUGH`, `WRITE_BEHIND`, and `WRITE_AROUND` strategies, eviction policy controls, failure mode simulations (Stampede, Penetration, Avalanche), and live metrics.
  - Next.js 16 interactive frontend dashboard for experimenting with caching strategies, visualizing cache hits/misses/latency, triggering failure modes, and inspecting Redis state.
  - Comprehensive technical guide and hands-on lab walkthrough in `topics/01-caching/README.md`.
