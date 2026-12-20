# 05 · Message Queues & Async Processing Lab

Interactive telemetry lab demonstrating **RabbitMQ 4 (AMQP)** exchanges, competing consumers vs. pub/sub fanout, manual acknowledgments, backpressure, retries with exponential backoff, Dead Letter Queues (DLQ), replay workflows, and **PostgreSQL-backed idempotent consumers**.

## Architecture & AMQP Topology

```mermaid
flowchart LR
    P["Producer (REST API)"] -->|routing key: order.created| DX["orders.direct (DirectExchange)"]
    P -->|fanout broadcast| FX["orders.fanout (FanoutExchange)"]

    DX --> OQ["orders.queue (Durable, DLX enabled)"]
    OQ --> C1["Consumer 1 (Manual ACK)"]
    OQ --> C2["Consumer 2 (Manual ACK)"]

    C1 -->|"Processed (unique key)"| PG[("PostgreSQL (idempotency_keys & message_records)")]
    C2 -->|"Processed (unique key)"| PG

    OQ -->|"basicNack(requeue=false) after maxRetries"| DLX["orders.dlx (Dead Letter Exchange)"]
    DLX -->|routing key: orders.dlq| DLQ["orders.dlq (Dead Letter Queue)"]
    DLQ -->|"Replay (clear poison)"| DX

    FX --> AQ["audit.queue"]
    FX --> ANQ["analytics.queue"]
    AQ --> AC["Audit Subscriber"]
    ANQ --> ANC["Analytics Subscriber"]
```

## Core Concepts Demonstrated

1. **Competing Consumers (Work Queue)**:
   - `orders.direct` routes each message to a single shared `orders.queue`.
   - Two concurrent consumers (`ordersCompetingListener`, `prefetch=1`, `AcknowledgeMode.MANUAL`) pull work one message at a time so each order is processed by **one** worker.
2. **Pub/Sub Fanout (Broadcast)**:
   - `orders.fanout` ignores routing keys and copies every message into both `audit.queue` and `analytics.queue`.
   - Each independent subscriber receives **every** event without competing with the others.
3. **Backpressure & Manual ACK**:
   - Pausing consumers stops the RabbitMQ listener containers via `RabbitListenerEndpointRegistry`.
   - Bursts stack visibly inside RabbitMQ queues instead of overwhelming downstream workers. Resuming drains them in controlled order.
4. **Retries, Exponential Backoff & Poison Pills**:
   - Failed or poison-pill messages retry with exponential backoff (`baseBackoffMs * 2^(attempt - 1)`, capped at `10s`).
   - Once `attemptCount >= maxRetries`, the listener sends `channel.basicNack(deliveryTag, false, false)`, and RabbitMQ routes the rejected message via `orders.dlx` into `orders.dlq`.
5. **Dead Letter Queue (DLQ) Inspection & Replay**:
   - `GET /api/v1/dlq` peeks real messages sitting in `orders.dlq` (`basicGet` + `basicNack(requeue=true)` so nothing is dropped).
   - `POST /api/v1/dlq/replay` optionally clears the poison flag, resets attempts, marks `REPLAYED`, and republishes to `orders.direct`.
6. **Idempotent Consumers**:
   - When `idempotencyEnabled = true`, consumers insert the `idempotency_key` into PostgreSQL's `idempotency_keys` table (enforced by a `PRIMARY KEY` unique constraint).
   - Re-deliveries or duplicate publishes hit the constraint and are ACKed cleanly with status `DEDUPLICATED` instead of double-processing.

## Ports

| Service | Port | Notes |
| --- | --- | --- |
| Frontend (Next.js 16) | `3005` | `http://localhost:3005` |
| Backend (Spring Boot 4.2) | `8085` | `http://localhost:8085/api/v1` |
| RabbitMQ AMQP | `5672` | user `mq_user` / pass `mq_pass` |
| RabbitMQ Management UI | `15672` | `http://localhost:15672` (`mq_user` / `mq_pass`) |
| PostgreSQL 16 | `5435` | DB `mq_lab`, user `mq_user` / pass `mq_pass` |

## Quick Start

### 1. Start Infrastructure (Podman / Docker)

```powershell
cd topics/05-message-queues
docker-compose.exe up -d
```

Wait until both `sd-mq-rabbitmq` and `sd-mq-postgres` report `healthy`.

### 2. Start Backend (Spring Boot 4.2.1 · Java 21)

```powershell
cd topics/05-message-queues/backend
mvn spring-boot:run
```

### 3. Start Frontend (Next.js 16 · pnpm)

```powershell
cd topics/05-message-queues/frontend
pnpm install
pnpm dev
```

Open `http://localhost:3005`.

### 4. Tear Down

```powershell
cd topics/05-message-queues
docker-compose.exe down
```

## Example `curl` Commands

```bash
# Health check
curl http://localhost:8085/api/v1/health

# Publish a normal order
curl -X POST http://localhost:8085/api/v1/messages/publish \
  -H "Content-Type: application/json" \
  -d '{"orderId":"ORD-1001","payload":"{\"item\":\"Laptop\",\"amount\":1499}","idempotencyKey":"idem-1001","poison":false}'

# Publish a poison pill (retries then lands in orders.dlq)
curl -X POST http://localhost:8085/api/v1/messages/publish \
  -H "Content-Type: application/json" \
  -d '{"orderId":"ORD-BAD-1","payload":"{\"item\":\"Corrupted\"}","idempotencyKey":"idem-bad-1","poison":true}'

# Pause consumers to demonstrate backpressure, then send a burst
curl -X PUT http://localhost:8085/api/v1/config \
  -H "Content-Type: application/json" \
  -d '{"consumersPaused":true}'

curl -X POST http://localhost:8085/api/v1/experiments/burst \
  -H "Content-Type: application/json" \
  -d '{"count":15,"poisonCount":2}'

# Check queue depths & peek DLQ
curl http://localhost:8085/api/v1/queues/stats
curl http://localhost:8085/api/v1/dlq

# Replay DLQ (clearing poison flag)
curl -X POST http://localhost:8085/api/v1/dlq/replay \
  -H "Content-Type: application/json" \
  -d '{"clearPoison":true}'

# Switch to Pub/Sub Fanout mode
curl -X PUT http://localhost:8085/api/v1/config \
  -H "Content-Type: application/json" \
  -d '{"routingMode":"PUB_SUB_FANOUT","consumersPaused":false}'

# Publish duplicate of an existing message UUID
curl -X POST http://localhost:8085/api/v1/messages/publish-duplicate \
  -H "Content-Type: application/json" \
  -d '{"messageId":"<uuid-from-GET-messages>"}'

# Metrics & Reset
curl http://localhost:8085/api/v1/metrics
curl -X POST http://localhost:8085/api/v1/metrics/reset
```

## Verification Tests

```powershell
# Backend unit tests & build
cd topics/05-message-queues/backend
mvn test
mvn package -DskipTests

# Frontend type-check & production build
cd topics/05-message-queues/frontend
pnpm exec tsc --noEmit
pnpm build
```
