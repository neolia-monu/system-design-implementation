package com.systemdesign.locking.repository;

import com.systemdesign.locking.domain.WriteHistoryEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface WriteHistoryRepository extends JpaRepository<WriteHistoryEntry, Long> {

    List<WriteHistoryEntry> findTop50ByOrderByCreatedAtDesc();

    @Query("SELECT COALESCE(MAX(w.fencingToken), 0) FROM WriteHistoryEntry w")
    long findMaxObservedToken();
}
