-- ============================================================================
-- Sliding Window Log Rate Limiter (Atomic Redis Lua Script)
-- Redis Data Structure: SORTED SET (ZSET) of request timestamps
-- Time Complexity: O(log N + M) where M = expired entries pruned
-- Space Complexity: O(limit) per client key (stores every accepted request)
--
-- Exact, zero boundary-spike vulnerability, at the cost of higher RAM per key.
--
-- KEYS[1] = sorted set key (e.g., rl:swl:{client:alice})
-- ARGV[1] = limit (max requests allowed in rolling window)
-- ARGV[2] = window_ms (rolling window duration in ms)
-- ARGV[3] = now_ms (epoch timestamp in ms)
-- ARGV[4] = cost (number of entries to record, default 1)
-- ARGV[5] = request_id (unique suffix to avoid ZSET member collisions)
--
-- Returns: { allowed, remaining, limit, retry_after_ms, reset_epoch_s, state_info }
-- ============================================================================
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local req_id = ARGV[5] or '0'

if limit <= 0 then limit = 1 end
if window_ms <= 0 then window_ms = 1000 end
if cost <= 0 then cost = 1 end

local window_start_ms = now_ms - window_ms

-- 1. Evict all timestamps outside the rolling window [now - window, now]
local pruned = redis.call('ZREMRANGEBYSCORE', key, '-inf', window_start_ms)

-- 2. Count active requests currently in the window
local current_count = redis.call('ZCARD', key)

local allowed = 0
local retry_after_ms = 0
local oldest_score = now_ms

if (current_count + cost) <= limit then
    for i = 1, cost do
        local member = string.format('%d:%s:%d', now_ms, req_id, i)
        redis.call('ZADD', key, now_ms, member)
    end
    current_count = current_count + cost
    allowed = 1
    redis.call('PEXPIRE', key, math.max(5000, window_ms + 1000))
else
    -- Compute exact time until the oldest needed request exits the window
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    if #oldest >= 2 then
        oldest_score = tonumber(oldest[2])
        retry_after_ms = math.max(1, (oldest_score + window_ms) - now_ms)
    else
        retry_after_ms = window_ms
    end
end

local oldest_entry = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
if #oldest_entry >= 2 then
    oldest_score = tonumber(oldest_entry[2])
end
local reset_epoch_s = math.ceil((oldest_score + window_ms) / 1000.0)
local remaining = math.max(0, limit - current_count)

local state_info = string.format(
    'logSize=%d;limit=%d;pruned=%d;windowMs=%d;oldestMs=%d;cost=%d',
    current_count, limit, pruned, window_ms, math.floor(oldest_score), cost
)

return { allowed, math.floor(remaining), math.floor(limit), math.floor(retry_after_ms), reset_epoch_s, state_info }
