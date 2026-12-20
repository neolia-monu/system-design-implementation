package com.systemdesign.locking.service;

import com.systemdesign.locking.repository.ProtectedResourceRepository;
import com.systemdesign.locking.repository.WriteHistoryRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.concurrent.atomic.AtomicLong;

/**
 * Generates strictly monotonically increasing fencing tokens.
 * Syncs with the maximum token stored in PostgreSQL on startup so restarts never regress.
 */
@Service
public class FencingTokenService {

    private static final Logger log = LoggerFactory.getLogger(FencingTokenService.class);

    private final ProtectedResourceRepository resourceRepository;
    private final WriteHistoryRepository historyRepository;
    private final AtomicLong counter = new AtomicLong(0);

    public FencingTokenService(
            ProtectedResourceRepository resourceRepository,
            WriteHistoryRepository historyRepository) {
        this.resourceRepository = resourceRepository;
        this.historyRepository = historyRepository;
    }

    @PostConstruct
    public void syncFromDatabase() {
        try {
            long maxResource = resourceRepository.findMaxFencingToken();
            long maxHistory = historyRepository.findMaxObservedToken();
            long max = Math.max(maxResource, maxHistory);
            counter.accumulateAndGet(max, Math::max);
            log.info("Fencing token counter synced from PostgreSQL at {}", counter.get());
        } catch (Exception ex) {
            log.warn("Could not sync fencing token counter from PostgreSQL at startup: {}", ex.getMessage());
        }
    }

    public long nextToken() {
        return counter.incrementAndGet();
    }

    public long currentToken() {
        return counter.get();
    }

    public long peekNextToken() {
        return counter.get() + 1;
    }
}
