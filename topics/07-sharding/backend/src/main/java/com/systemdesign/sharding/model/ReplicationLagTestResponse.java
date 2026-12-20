package com.systemdesign.sharding.model;

import java.util.List;

public record ReplicationLagTestResponse(
        String orderId,
        long userId,
        String region,
        String primaryShard,
        int lagMs,
        boolean readYourWritesEnabled,
        ImmediateReadResult immediateReadWithoutRyow,
        ImmediateReadResult immediateReadWithRyow,
        ImmediateReadResult activeConfigImmediateRead,
        boolean replicaCaughtUp,
        long catchUpObservedMs,
        List<TraceStep> steps,
        String summary
) {
    public record ImmediateReadResult(
            String servedBy,
            boolean found,
            boolean staleReadDetected,
            double latencyMs
    ) {
    }
}
