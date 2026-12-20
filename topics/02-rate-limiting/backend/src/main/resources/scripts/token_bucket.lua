-- ============================================================================
-- Token Bucket Rate Limiter (Atomic Redis Lua Script)
-- Redis Data Structure: HASH { tokens, last_refill_ms }
-- Time Complexity: O(1)   |   Space Complexity: O(1) per client key
--
-- KEYS[1] = rate limit key (e.g., rl:tb:{client:alice})
-- ARGV[1] = capacity (max burst tokens)
-- ARGV[2] = refill_rate_per_second (tokens added per second)
-- ARGV[3] = now_ms (epoch timestamp in ms; pass Redis TIME in strict clock mode)
-- ARGV[4] = cost (tokens requested, default 1)
--
-- Returns: { allowed, remaining, limit, retry_after_ms, reset_epoch_s, state_info }
-- ============================================================================
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

if capacity <= 0 then capacity = 1 end
if refill_rate <= 0 then refill_rate = 1 end
if cost <= 0 then cost = 1 end

local state = redis.call('HMGET', key, 'tokens', 'last_refill_ms')
local tokens = tonumber(state[1])
local last_refill_ms = tonumber(state[2])

if tokens == nil or last_refill_ms == nil then
    tokens = capacity
    last_refill_ms = now_ms
else
    local elapsed_ms = math.max(0, now_ms - last_refill_ms)
    local refilled = (elapsed_ms / 1000.0) * refill_rate
    tokens = math.min(capacity, tokens + refilled)
    last_refill_ms = now_ms
end

local allowed = 0
local retry_after_ms = 0

if tokens >= cost then
    tokens = tokens - cost
    allowed = 1
else
    local deficit = cost - tokens
    retry_after_ms = math.ceil((deficit / refill_rate) * 1000.0)
end

-- Compute seconds until bucket is full again (reset header)
local tokens_to_full = math.max(0, capacity - tokens)
local ms_to_full = math.ceil((tokens_to_full / refill_rate) * 1000.0)
local reset_epoch_s = math.floor((now_ms + ms_to_full) / 1000.0)

-- Persist updated state with safe TTL (>= 2x full-refill window, min 5s)
local ttl_ms = math.max(5000, math.ceil((capacity / refill_rate) * 2000.0))
redis.call('HSET', key, 'tokens', string.format('%.4f', tokens), 'last_refill_ms', tostring(last_refill_ms))
redis.call('PEXPIRE', key, ttl_ms)

local remaining = math.max(0, math.floor(tokens))
local state_info = string.format(
    'tokens=%.2f;capacity=%d;refillRate=%.2f;cost=%d;lastRefillMs=%d;ttlMs=%d',
    tokens, capacity, refill_rate, cost, last_refill_ms, ttl_ms
)

return { allowed, remaining, math.floor(capacity), math.floor(retry_after_ms), reset_epoch_s, state_info }
