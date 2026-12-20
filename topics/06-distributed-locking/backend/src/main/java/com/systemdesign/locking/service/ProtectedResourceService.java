package com.systemdesign.locking.service;

import com.systemdesign.locking.domain.ProtectedResource;
import com.systemdesign.locking.domain.WriteHistoryEntry;
import com.systemdesign.locking.dto.ApiDtos.ProtectedResourceDto;
import com.systemdesign.locking.dto.ApiDtos.WriteHistoryDto;
import com.systemdesign.locking.dto.ApiDtos.WriteResourceResponse;
import com.systemdesign.locking.repository.ProtectedResourceRepository;
import com.systemdesign.locking.repository.WriteHistoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class ProtectedResourceService {

    private final ProtectedResourceRepository resourceRepository;
    private final WriteHistoryRepository historyRepository;
    private final LockConfigService configService;
    private final LockMetricsService metricsService;

    public ProtectedResourceService(
            ProtectedResourceRepository resourceRepository,
            WriteHistoryRepository historyRepository,
            LockConfigService configService,
            LockMetricsService metricsService) {
        this.resourceRepository = resourceRepository;
        this.historyRepository = historyRepository;
        this.configService = configService;
        this.metricsService = metricsService;
    }

    @Transactional
    public WriteResourceResponse write(String resourceKey, String owner, long submittedToken, String value) {
        boolean fencingEnabled = configService.getConfig().fencingTokensEnabled();
        resourceRepository.ensureExists(resourceKey);

        ProtectedResource before = resourceRepository.findByResourceKey(resourceKey)
                .orElseThrow(() -> new IllegalStateException("Resource not found after ensureExists: " + resourceKey));
        long previousToken = before.getLastFencingToken();
        boolean isStale = submittedToken <= previousToken;

        List<String> steps = new ArrayList<>();
        steps.add("Incoming write: owner=" + owner + ", resource=" + resourceKey + ", token=" + submittedToken + ", value=\"" + value + "\"");
        steps.add("Current DB state: lastOwner=" + before.getLastOwner() + ", lastFencingToken=" + previousToken + ", fencingGuard=" + (fencingEnabled ? "ON" : "OFF"));

        boolean accepted;
        String reason;
        if (fencingEnabled) {
            int updatedRows = resourceRepository.updateWithFencingGuard(resourceKey, owner, submittedToken, value);
            if (updatedRows == 1) {
                accepted = true;
                reason = "ACCEPTED: fencing token " + submittedToken + " > " + previousToken;
                steps.add("SQL: UPDATE ... WHERE last_fencing_token < " + submittedToken + " -> 1 row updated");
            } else {
                accepted = false;
                reason = "REJECTED (409 Conflict): stale fencing token " + submittedToken + " <= current " + previousToken;
                steps.add("SQL: UPDATE ... WHERE last_fencing_token < " + submittedToken + " -> 0 rows updated (STALE WRITER BLOCKED!)");
            }
        } else {
            resourceRepository.updateUnguarded(resourceKey, owner, submittedToken, value);
            accepted = true;
            if (isStale) {
                reason = "OVERWRITTEN (UNSAFE!): fencing disabled, stale token " + submittedToken + " overwrote newer token " + previousToken;
                steps.add("SQL: UNGUARDED UPDATE (no token check!) -> 1 row OVERWRITTEN with stale data!");
            } else {
                reason = "ACCEPTED (unguarded): token " + submittedToken + " wrote without fencing guard";
                steps.add("SQL: UNGUARDED UPDATE -> 1 row updated");
            }
        }

        Instant now = Instant.now();
        ProtectedResource after = resourceRepository.findByResourceKey(resourceKey).orElse(before);
        historyRepository.save(new WriteHistoryEntry(
                resourceKey,
                owner,
                submittedToken,
                value,
                previousToken,
                accepted,
                fencingEnabled,
                reason,
                now
        ));

        metricsService.recordWrite(accepted, isStale, fencingEnabled);
        metricsService.recordEvent(
                "WRITE",
                !accepted ? "BLOCKED" : (isStale && !fencingEnabled ? "ERROR" : "OK"),
                owner + " write (token #" + submittedToken + ") -> " + (accepted ? (isStale ? "CORRUPTED" : "ACCEPTED") : "BLOCKED"),
                reason
        );

        return new WriteResourceResponse(
                accepted,
                fencingEnabled,
                isStale,
                resourceKey,
                owner,
                submittedToken,
                previousToken,
                after.getLastFencingToken(),
                after.getValue(),
                after.getLastOwner(),
                reason,
                steps,
                now
        );
    }

    public List<ProtectedResourceDto> listResources() {
        return resourceRepository.findAll().stream()
                .map(r -> new ProtectedResourceDto(
                        r.getResourceKey(),
                        r.getValue(),
                        r.getLastOwner(),
                        r.getLastFencingToken(),
                        r.getUpdatedAt()))
                .toList();
    }

    public List<WriteHistoryDto> listRecentHistory() {
        return historyRepository.findTop50ByOrderByCreatedAtDesc().stream()
                .map(h -> new WriteHistoryDto(
                        h.getId(),
                        h.getResourceKey(),
                        h.getOwner(),
                        h.getFencingToken(),
                        h.getAttemptedValue(),
                        h.getPreviousToken(),
                        h.isAccepted(),
                        h.isFencingEnabled(),
                        h.getReason(),
                        h.getCreatedAt()))
                .toList();
    }

    public boolean isPostgresUp() {
        try {
            resourceRepository.count();
            return true;
        } catch (Exception ex) {
            return false;
        }
    }
}
