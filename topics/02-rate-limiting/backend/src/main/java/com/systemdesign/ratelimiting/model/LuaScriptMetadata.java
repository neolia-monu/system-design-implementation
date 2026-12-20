package com.systemdesign.ratelimiting.model;

public record LuaScriptMetadata(
        Algorithm algorithm,
        String displayName,
        String fileName,
        String redisDataType,
        String timeComplexity,
        String spaceComplexity,
        String sha1,
        String keyPattern,
        String description,
        String pros,
        String cons,
        boolean boundarySafe,
        String burstHandling,
        String source
) {}
