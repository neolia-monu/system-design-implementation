package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.CacheKeyInfo;
import com.systemdesign.caching.dto.DeleteKeyResponse;
import com.systemdesign.caching.dto.FlushCacheResponse;
import com.systemdesign.caching.dto.UpdateTtlRequest;
import com.systemdesign.caching.dto.WarmCacheResponse;
import com.systemdesign.caching.exception.InvalidRequestException;
import com.systemdesign.caching.exception.ResourceNotFoundException;
import com.systemdesign.caching.service.CachingService;
import com.systemdesign.caching.service.RedisCacheService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/cache")
public class CacheAdminController {

    private final RedisCacheService redisCacheService;
    private final CachingService cachingService;

    public CacheAdminController(RedisCacheService redisCacheService, CachingService cachingService) {
        this.redisCacheService = redisCacheService;
        this.cachingService = cachingService;
    }

    @GetMapping("/keys")
    public List<CacheKeyInfo> listKeys() {
        return redisCacheService.listAppKeys();
    }

    @PutMapping("/keys/ttl")
    public CacheKeyInfo updateKeyTtl(
            @RequestParam String key,
            @Valid @RequestBody UpdateTtlRequest request) {
        String normalizedKey = requireNonBlankKey(key);
        return redisCacheService.updateTtl(normalizedKey, request.ttlSeconds())
                .orElseThrow(() -> new ResourceNotFoundException("Cache key not found: " + normalizedKey));
    }

    @DeleteMapping("/keys")
    public DeleteKeyResponse deleteKey(@RequestParam String key) {
        String normalizedKey = requireNonBlankKey(key);
        boolean deleted = redisCacheService.delete(normalizedKey);
        return new DeleteKeyResponse(deleted, normalizedKey);
    }

    @PostMapping("/flush")
    public FlushCacheResponse flush() {
        return cachingService.flushCache();
    }

    @PostMapping("/warm")
    public WarmCacheResponse warm() {
        return cachingService.warmCache();
    }

    private String requireNonBlankKey(String key) {
        if (key == null || key.isBlank()) {
            throw new InvalidRequestException("Query parameter 'key' must not be blank");
        }
        return key.trim();
    }
}
