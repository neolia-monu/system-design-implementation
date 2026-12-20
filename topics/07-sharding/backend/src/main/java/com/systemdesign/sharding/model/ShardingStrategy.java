package com.systemdesign.sharding.model;

public enum ShardingStrategy {
    HASH_MODULO,
    RANGE_BASED,
    GEO_DIRECTORY
}
