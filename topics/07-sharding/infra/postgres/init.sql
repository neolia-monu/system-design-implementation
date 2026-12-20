CREATE TABLE IF NOT EXISTS orders (
    order_id     VARCHAR(64) PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    region       VARCHAR(16) NOT NULL,
    amount       NUMERIC(10, 2) NOT NULL,
    status       VARCHAR(32) NOT NULL,
    shard_source VARCHAR(32) NOT NULL,
    version      BIGINT NOT NULL DEFAULT 1,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_region ON orders (region);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
