package com.systemdesign.consistenthashing.model;

import java.util.List;

public record NodeActionResult(
        String nodeId,
        String action,
        List<String> activeNodesAfter,
        int totalKeysBefore,
        int totalKeysAfter,
        int keysMoved,
        double movementPercent,
        double moduloWouldMovePercent,
        double theoreticalMovePercent,
        double durationMs,
        List<MigrationEvent> migrationEvents,
        String note
) {
}
