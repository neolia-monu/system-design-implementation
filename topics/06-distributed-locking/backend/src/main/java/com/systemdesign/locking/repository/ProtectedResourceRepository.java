package com.systemdesign.locking.repository;

import com.systemdesign.locking.domain.ProtectedResource;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ProtectedResourceRepository extends JpaRepository<ProtectedResource, String> {

    @Query("SELECT COALESCE(MAX(p.lastFencingToken), 0) FROM ProtectedResource p")
    long findMaxFencingToken();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE protected_resources
            SET value = :value,
                last_owner = :owner,
                last_fencing_token = :token,
                updated_at = NOW()
            WHERE resource_key = :resourceKey
              AND last_fencing_token < :token
            """, nativeQuery = true)
    int updateWithFencingGuard(
            @Param("resourceKey") String resourceKey,
            @Param("owner") String owner,
            @Param("token") long token,
            @Param("value") String value);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE protected_resources
            SET value = :value,
                last_owner = :owner,
                last_fencing_token = :token,
                updated_at = NOW()
            WHERE resource_key = :resourceKey
            """, nativeQuery = true)
    int updateUnguarded(
            @Param("resourceKey") String resourceKey,
            @Param("owner") String owner,
            @Param("token") long token,
            @Param("value") String value);

    @Modifying
    @Query(value = """
            INSERT INTO protected_resources (resource_key, value, last_owner, last_fencing_token, updated_at)
            VALUES (:resourceKey, 'initialized', 'system', 0, NOW())
            ON CONFLICT (resource_key) DO NOTHING
            """, nativeQuery = true)
    void ensureExists(@Param("resourceKey") String resourceKey);

    Optional<ProtectedResource> findByResourceKey(String resourceKey);
}
