package com.systemdesign.ratelimiting.model;

public enum Algorithm {
    TOKEN_BUCKET(
            "Token Bucket",
            "tb",
            "token_bucket.lua",
            "HASH",
            "O(1)",
            "O(1)",
            "Allows controlled bursts up to capacity while sustaining an average refill rate.",
            "Bursty traffic friendly; O(1) memory & latency; industry standard (Stripe, AWS API Gateway)",
            "Two tuning knobs (capacity + refill rate); slightly more math than fixed window",
            true,
            "Allows bursts up to capacity"
    ),
    LEAKY_BUCKET(
            "Leaky Bucket",
            "lb",
            "leaky_bucket.lua",
            "HASH",
            "O(1)",
            "O(1)",
            "Models a bounded FIFO queue draining at a strict constant outflow rate.",
            "Smooths downstream traffic spikes; O(1) memory; protects fragile databases",
            "Bursts fill the queue and cause rejections/delays even when recently idle",
            true,
            "Absorbs up to queue capacity, drains steadily"
    ),
    FIXED_WINDOW(
            "Fixed Window",
            "fw",
            "fixed_window.lua",
            "STRING",
            "O(1)",
            "O(1)",
            "Simple integer counter per discrete aligned time window bucket.",
            "Simplest implementation; tiny single-integer memory; ultra fast INCR",
            "Vulnerable to 2x boundary spike attacks straddling window edges",
            false,
            "Up to 2x limit across window boundary"
    ),
    SLIDING_WINDOW_LOG(
            "Sliding Window Log",
            "swl",
            "sliding_window_log.lua",
            "ZSET",
            "O(log N + M)",
            "O(limit)",
            "Tracks every accepted request timestamp in a Redis Sorted Set for exact rolling windows.",
            "100% accurate; zero boundary spikes; exact Retry-After from oldest entry",
            "High memory footprint under large limits or many concurrent clients",
            true,
            "Strict rolling limit, no boundary burst"
    ),
    SLIDING_WINDOW_COUNTER(
            "Sliding Window Counter",
            "swc",
            "sliding_window_counter.lua",
            "STRING × 2",
            "O(1)",
            "O(1)",
            "Weighted blend of previous and current window counters approximating a rolling window.",
            "O(1) memory; smooths boundary spikes (Cloudflare/Kong style); fast",
            "Assumes uniform traffic in previous window; minor approximation error",
            true,
            "Smoothed weighted limit across boundary"
    );

    private final String displayName;
    private final String prefix;
    private final String scriptFile;
    private final String redisDataType;
    private final String timeComplexity;
    private final String spaceComplexity;
    private final String description;
    private final String pros;
    private final String cons;
    private final boolean boundarySafe;
    private final String burstHandling;

    Algorithm(
            String displayName,
            String prefix,
            String scriptFile,
            String redisDataType,
            String timeComplexity,
            String spaceComplexity,
            String description,
            String pros,
            String cons,
            boolean boundarySafe,
            String burstHandling
    ) {
        this.displayName = displayName;
        this.prefix = prefix;
        this.scriptFile = scriptFile;
        this.redisDataType = redisDataType;
        this.timeComplexity = timeComplexity;
        this.spaceComplexity = spaceComplexity;
        this.description = description;
        this.pros = pros;
        this.cons = cons;
        this.boundarySafe = boundarySafe;
        this.burstHandling = burstHandling;
    }

    public String getDisplayName() { return displayName; }
    public String getPrefix() { return prefix; }
    public String getScriptFile() { return scriptFile; }
    public String getRedisDataType() { return redisDataType; }
    public String getTimeComplexity() { return timeComplexity; }
    public String getSpaceComplexity() { return spaceComplexity; }
    public String getDescription() { return description; }
    public String getPros() { return pros; }
    public String getCons() { return cons; }
    public boolean isBoundarySafe() { return boundarySafe; }
    public String getBurstHandling() { return burstHandling; }
}
