# 03 · Load Balancing & Circuit Breaker Lab

Interactive telemetry console demonstrating **L7 HTTP load balancing**, **active health checks**, **Redis sticky sessions**, **Spring Cloud LoadBalancer**, and **Resilience4j circuit breakers** routing real traffic across **3 live Nginx upstream containers**.

## Architecture

```text
  Next.js 16 Dashboard (:3003)
            │
            ▼  REST / JSON (CORS enabled)
  Spring Boot 4.2.1 Proxy API (:8083)
    ├── Spring Cloud LoadBalancer (2026.0.1) + custom ServiceInstanceListSupplier
    ├── Resilience4j CircuitBreakerFactory (CLOSED -> OPEN -> HALF_OPEN)
    ├── Scheduled Active Health Checker (GET /health every 5s)
    └── Optional Sticky Session Pinning ──► Redis 7.4 (:6383)
            │
            ├──► Nginx node-1 (:9001)  [az-1, default weight 1]
            ├──► Nginx node-2 (:9002)  [az-2, default weight 2]
            └──► Nginx node-3 (:9003)  [az-3, default weight 3]
```

## Implemented Load Balancing Algorithms

| Algorithm | Key Behavior | Ideal Use Case |
| --- | --- | --- |
| `ROUND_ROBIN` | Cycles sequentially across all healthy upstream nodes | Homogeneous stateless APIs |
| `WEIGHTED_ROUND_ROBIN` | Nginx-style Smooth Weighted Round Robin (interleaves proportionally by weight `1–10`) | Mixed instance capacities & canary traffic |
| `LEAST_CONNECTIONS` | Chooses node with fewest active in-flight calls; breaks ties by avg latency | Variable request durations / slow upstream nodes |
| `IP_HASH` | Deterministic SHA-256 hash of `clientIp` over sorted healthy nodes | Cache locality & soft client affinity |
| `SPRING_CLOUD_LB` | Delegates selection to Spring Cloud's `LoadBalancerClient` backed by our live `ServiceInstanceListSupplier` | JVM microservice discovery + Resilience4j |

### Resilience4j Circuit Breaker Configuration

Every upstream node gets an isolated circuit breaker (`upstream-node-1`, `upstream-node-2`, `upstream-node-3`):

- `slidingWindowSize`: `6` (count-based)
- `minimumNumberOfCalls`: `3`
- `failureRateThreshold`: `50%`
- `waitDurationInOpenState`: `10s`
- `permittedNumberOfCallsInHalfOpenState`: `2`
- Automatic transition `OPEN → HALF_OPEN` enabled

## Ports

| Service | Container / Process | Port |
| --- | --- | --- |
| Next.js Frontend | `pnpm dev` / `pnpm start` | `3003` |
| Spring Boot Backend | `load-balancing-lab-backend` | `8083` |
| Redis 7.4 (Sticky Map) | `sd-lb-redis` | `6383` |
| Nginx Upstream Node 1 | `sd-lb-node-1` | `9001` |
| Nginx Upstream Node 2 | `sd-lb-node-2` | `9002` |
| Nginx Upstream Node 3 | `sd-lb-node-3` | `9003` |

## Quick Start

### 1. Start Infrastructure (Redis + 3 Nginx Containers)

```powershell
cd topics/03-load-balancing
docker-compose up -d
```

### 2. Start Backend (Spring Boot 4.2.1 / Java 21)

```powershell
cd topics/03-load-balancing/backend
mvn test
mvn package -DskipTests
java -jar target/load-balancing-lab-backend-0.1.0.jar
```

### 3. Start Frontend (Next.js 16 / React 19 / Tailwind 4)

```powershell
cd topics/03-load-balancing/frontend
pnpm install
pnpm dev
```

Open `http://localhost:3003`.

### Tear Down

```powershell
cd topics/03-load-balancing
docker-compose down
```

## API & `curl` Examples

```powershell
# Health overview
curl http://localhost:8083/api/v1/health

# Read / update active LB algorithm & flags
curl http://localhost:8083/api/v1/config
curl -X PUT http://localhost:8083/api/v1/config `
  -H "Content-Type: application/json" `
  -d '{"algorithm":"WEIGHTED_ROUND_ROBIN","activeHealthChecks":true,"circuitBreakerEnabled":true,"stickySessionsEnabled":false}'

# Inspect or tune a node
curl http://localhost:8083/api/v1/nodes
curl -X PUT http://localhost:8083/api/v1/nodes/node-2 `
  -H "Content-Type: application/json" `
  -d '{"weight":5,"simulatedDown":false,"artificialDelayMs":0,"errorRatePercent":0}'

# Proxy a real request to an Nginx container and view the trace
curl -X POST http://localhost:8083/api/v1/proxy/request `
  -H "Content-Type: application/json" `
  -d '{"clientIp":"203.0.113.42","path":"/api/work"}'

# Run a concurrent traffic burst (RANDOM or FIXED client IP mode)
curl -X POST http://localhost:8083/api/v1/experiments/traffic-burst `
  -H "Content-Type: application/json" `
  -d '{"count":30,"concurrency":6,"clientIpMode":"FIXED","fixedClientIp":"203.0.113.42"}'

# Run Failover & Resilience4j Circuit Breaker trip experiment
curl -X POST http://localhost:8083/api/v1/experiments/failover `
  -H "Content-Type: application/json" `
  -d '{"downNodeId":"node-2","requestCount":12,"restoreAfter":true,"triggerViaErrorRate":true}'

# View / reset metrics
curl http://localhost:8083/api/v1/metrics
curl -X POST http://localhost:8083/api/v1/metrics/reset
```

## Tech Stack Notes

- **Spring Boot `4.2.1` + Jackson 3 (`tools.jackson.*`)**: No `jackson-datatype-jsr310` needed; `java.time.Instant` serializes as ISO-8601 natively. Do **not** set `spring.jackson.serialization.write-dates-as-timestamps` in `application.yml`.
- **Spring Cloud `2026.0.1`**: `spring-cloud-starter-loadbalancer` + `spring-cloud-starter-circuitbreaker-resilience4j`.
- **Frontend**: Next.js `16.5.3`, React `19.3.1`, TypeScript `5.8`, Tailwind CSS `4.3.5`, `lucide-react`.
