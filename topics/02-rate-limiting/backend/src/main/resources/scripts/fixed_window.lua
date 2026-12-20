-- ============================================================================
-- Fixed Window Counter Rate Limiter (Atomic Redis Lua Script)
-- Redis Data Structure: STRING (integer counter per discrete window bucket)
-- Time Complexity: O(1)   |   Space Complexity: O(1) per client key per window
--
-- WARNING: Vulnerable to the 2x Boundary Spike Attack!
-- Sending `limit` requests at t = windowEnd - 50ms and `limit` requests at
-- t = windowEnd + 50ms admits 2 * limit requests within a 100ms span.
--
-- KEYS[1] = window-specific key (e.g., rl:fw:{client:alice}:173469600)
-- ARGV[1] = limit (max requests allowed per window)
-- ARGV[2] = window_ms (window duration in ms)
-- ARGV[3] = now_ms (epoch timestamp in ms)
-- ARGV[4] = cost (default 1)
--
-- Returns: { allowed, remaining, limit, retry_after_ms, reset_epoch_s, state_info }
-- ============================================================================
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

if limit <= 0 then limit = 1 end
if window_ms <= 0 then window_ms = 1000 end
if cost <= 0 then cost = 1 end

local current = tonumber(redis.call('GET', key) or '0')
local window_id = math.floor(now_ms / window_ms)
local window_end_ms = (window_id + 1) * window_ms
local reset_epoch_s = math.ceil(window_end_ms / 1000.0)
local ttl_ms = math.max(1000, window_end_ms - now_ms + 1000)

local allowed = 0
local retry_after_ms = 0

if (current + cost) <= limit then
    current = redis.call('INCRBY', key, cost)
    local existing_ttl = redis.call('PTTL', key)
    if existing_ttl < 0 then
        redis.call('PEXPIRE', key, ttl_ms)
    end
    allowed = 1
else
    retry_after_ms = math.max(1, window_end_ms - now_ms)
end

local remaining = math.max(0, limit - current)
local state_info = string.format(
    'count=%d;limit=%d;windowId=%d;windowMs=%d;windowEndMs=%d;cost=%d',
    current, limit, window_id, window_ms, window_end_ms, cost
)

return { allowed, math.floor(remaining), math.floor(limit), math.floor(retry_after_ms), reset_epoch_s, state_info }
