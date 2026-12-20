-- Idempotent schema initialization for Topic 05: Message Queues & Async Processing Lab

CREATE TABLE IF NOT EXISTS message_records (
    id UUID PRIMARY KEY,
    order_id VARCHAR(120) NOT NULL,
    idempotency_key VARCHAR(160) NOT NULL,
    routing_mode VARCHAR(40) NOT NULL,
    exchange_name VARCHAR(80) NOT NULL,
    routing_key VARCHAR(80) NOT NULL,
    queue_name VARCHAR(80),
    consumer_name VARCHAR(80),
    payload TEXT NOT NULL,
    poison BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(32) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    max_retries INT NOT NULL DEFAULT 3,
    last_error TEXT,
    processing_ms INT,
    replayed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_message_records_created_at
    ON message_records (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_message_records_status
    ON message_records (status);

CREATE INDEX IF NOT EXISTS idx_message_records_idempotency_key
    ON message_records (idempotency_key);

CREATE INDEX IF NOT EXISTS idx_message_records_order_id
    ON message_records (order_id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    idempotency_key VARCHAR(160) PRIMARY KEY,
    order_id VARCHAR(120) NOT NULL,
    first_message_id UUID NOT NULL,
    consumer_name VARCHAR(80),
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fanout_deliveries (
    id UUID PRIMARY KEY,
    message_id UUID NOT NULL,
    order_id VARCHAR(120) NOT NULL,
    queue_name VARCHAR(80) NOT NULL,
    consumer_name VARCHAR(80) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fanout_deliveries_created_at
    ON fanout_deliveries (created_at DESC);
