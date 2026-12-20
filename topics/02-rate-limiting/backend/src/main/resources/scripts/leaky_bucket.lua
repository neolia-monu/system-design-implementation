-- ============================================================================
-- Leaky Bucket Rate Limiter (Atomic Redis Lua Script)
-- Redis Data Structure: HASH { level, last_leak_ms }
-- Time Complexity: O(1)   |   Space Complexity: O(1) per client key
--
-- Models a bounded FIFO queue draining at a constant outflow rate.
-- Requests add water (`cost`) to the bucket; if `level + cost > capacity`,
-- the request overflows and is rejected (HTTP 429).
--
-- KEYS[1] = rate limit key (e.g., rl:lb:{client:alice})
-- ARGV[1] = capacity (max queue depth)
-- ARGV[2] = leak_rate_per_second (constant outflow rate)
-- ARGV[3] = now_ms (epoch timestamp in ms)
-- ARGV[4] = cost (queue slots requested, default 1)
--
-- Returns: { allowed, remaining, limit, retry_after_ms, reset_epoch_s, state_info }
-- ============================================================================
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local leak_rate = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

if capacity <= 0 then capacity = 1 end
if leak_rate <= 0 then leak_rate = 1 end
if cost <= 0 then cost = 1 end

local state = redis.call('HMGET', key, 'level', 'last_leak_ms')
local level = tonumber(state[1])
local last_leak_ms = tonumber(state[2])

if level == nil or last_leak_ms == nil then
    level = 0
    last_leak_ms = now_ms
else
    local elapsed_ms = math.max(0, now_ms - last_leak_ms)
    local leaked = (elapsed_ms / 1000.0) * leak_rate
    level = math.max(0, level - leaked)
    last_leak_ms = now_ms
end

local allowed = 0
local retry_after_ms = 0

if (level + cost) <= capacity + 1e-9 then
    level = level + cost
    allowed = 1
else
    local overflow = (level + cost) - capacity
    retry_after_ms = math.ceil((overflow / leak_rate) * 1000.0)
end

-- Time until bucket completely drains (empty queue)
local ms_to_empty = math.ceil((level / leak_rate) * 1000.0)
local reset_epoch_s = math.floor((now_ms + ms_to_empty) / 1000.0)

local ttl_ms = math.max(5000, math.ceil((capacity / leak_rate) * 2000.0))
redis.call('HSET', key, 'level', string.format('%.4f', level), 'last_leak_ms', tostring(last_leak_ms))
redis.call('PEXPIRE', key, ttl_ms)

local remaining = math.max(0, math.floor(capacity - level + 1e-9))
local state_info = string.format(
    'level=%.2f;capacity=%d;leakRate=%.2f;free=%.2f;cost=%d;lastLeakMs=%d;ttlMs=%d',
    level, capacity, leak_rate, math.max(0, capacity - level), cost, last_leak_ms, ttl_ms
)

return { allowed, remaining, math.floor(capacity), math.floor(retry_after_ms), reset_epoch_s, state_info }
