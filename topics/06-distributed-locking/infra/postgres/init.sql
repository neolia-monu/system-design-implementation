-- Idempotent schema & seed data for Topic 06: Distributed Locking Lab

CREATE TABLE IF NOT EXISTS protected_resources (
    resource_key       VARCHAR(128) PRIMARY KEY,
    value              TEXT         NOT NULL DEFAULT '',
    last_owner         VARCHAR(64)  NOT NULL DEFAULT 'system',
    last_fencing_token BIGINT       NOT NULL DEFAULT 0,
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS write_history (
    id              BIGSERIAL    PRIMARY KEY,
    resource_key    VARCHAR(128) NOT NULL,
    owner           VARCHAR(64)  NOT NULL,
    fencing_token   BIGINT       NOT NULL,
    attempted_value TEXT         NOT NULL,
    previous_token  BIGINT       NOT NULL,
    accepted        BOOLEAN      NOT NULL,
    fencing_enabled BOOLEAN      NOT NULL,
    reason          TEXT         NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_write_history_created_at
    ON write_history (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_write_history_resource_key
    ON write_history (resource_key, created_at DESC);

INSERT INTO protected_resources (resource_key, value, last_owner, last_fencing_token, updated_at)
VALUES ('inventory:item-42', 'stock=100;status=available', 'seed', 0, NOW())
ON CONFLICT (resource_key) DO NOTHING;
