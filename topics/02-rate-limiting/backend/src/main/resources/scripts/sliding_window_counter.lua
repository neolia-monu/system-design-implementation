-- ============================================================================
-- Sliding Window Counter Rate Limiter (Atomic Redis Lua Script)
-- Redis Data Structure: Two STRING counters (current + previous window)
-- Time Complexity: O(1)   |   Space Complexity: O(1) per client key
--
-- Weighted hybrid combining Fixed Window's O(1) memory with Sliding Window's
-- boundary smoothing:
--   weighted = prev_count * (1 - elapsed_in_curr / window_ms) + curr_count
--
-- KEYS[1] = current window key   (e.g., rl:swc:{client:alice}:100)
-- KEYS[2] = previous window key  (e.g., rl:swc:{client:alice}:99)
--   Note: {client:alice} hash tag guarantees both keys share a Redis Cluster slot.
-- ARGV[1] = limit (max requests allowed per window)
-- ARGV[2] = window_ms (window duration in ms)
-- ARGV[3] = now_ms (epoch timestamp in ms)
-- ARGV[4] = cost (default 1)
--
-- Returns: { allowed, remaining, limit, retry_after_ms, reset_epoch_s, state_info }
-- ============================================================================
local curr_key = KEYS[1]
local prev_key = KEYS[2]
local limit = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

if limit <= 0 then limit = 1 end
if window_ms <= 0 then window_ms = 1000 end
if cost <= 0 then cost = 1 end

local curr_count = tonumber(redis.call('GET', curr_key) or '0')
local prev_count = tonumber(redis.call('GET', prev_key) or '0')

local window_id = math.floor(now_ms / window_ms)
local window_start_ms = window_id * window_ms
local window_end_ms = window_start_ms + window_ms
local elapsed_ms = math.max(0, now_ms - window_start_ms)
local elapsed_ratio = math.min(1.0, elapsed_ms / window_ms)
local prev_weight = 1.0 - elapsed_ratio

local weighted = (prev_count * prev_weight) + curr_count
local allowed = 0
local retry_after_ms = 0

if (weighted + cost) <= limit + 1e-9 then
    curr_count = redis.call('INCRBY', curr_key, cost)
    weighted = (prev_count * prev_weight) + curr_count
    -- Keep current window key alive across the next window so it can serve as prev_key
    redis.call('PEXPIRE', curr_key, math.max(2000, window_ms * 2 + 1000))
    allowed = 1
else
    -- Estimate when enough weight decays off the previous window to fit `cost`
    if prev_count > 0 then
        local excess = (weighted + cost) - limit
        local decay_ms = math.ceil((excess / prev_count) * window_ms)
        retry_after_ms = math.min(window_end_ms - now_ms, math.max(1, decay_ms))
    else
        retry_after_ms = math.max(1, window_end_ms - now_ms)
    end
end

local remaining = math.max(0, math.floor(limit - weighted + 1e-9))
local reset_epoch_s = math.ceil(window_end_ms / 1000.0)

local state_info = string.format(
    'prevCount=%d;currCount=%d;prevWeight=%.4f;weighted=%.2f;limit=%d;elapsedMs=%d;windowId=%d;cost=%d',
    prev_count, curr_count, prev_weight, weighted, limit, elapsed_ms, window_id, cost
)

return { allowed, remaining, math.floor(limit), math.floor(retry_after_ms), reset_epoch_s, state_info }
