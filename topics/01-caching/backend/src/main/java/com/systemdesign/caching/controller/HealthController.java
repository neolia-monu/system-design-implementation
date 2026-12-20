package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.HealthResponse;
import com.systemdesign.caching.service.RedisCacheService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;

@RestController
@RequestMapping("/api/v1")
public class HealthController {

    private final DataSource dataSource;
    private final RedisCacheService redisCacheService;

    public HealthController(DataSource dataSource, RedisCacheService redisCacheService) {
        this.dataSource = dataSource;
        this.redisCacheService = redisCacheService;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        String pg = checkPostgres();
        String redis = redisCacheService.ping() ? "UP" : "DOWN";
        String overall = ("UP".equals(pg) && "UP".equals(redis)) ? "UP" : "DEGRADED";
        return new HealthResponse(overall, pg, redis, Instant.now());
    }

    private String checkPostgres() {
        try (Connection conn = dataSource.getConnection()) {
            return conn.isValid(2) ? "UP" : "DOWN";
        } catch (Exception ex) {
            return "DOWN";
        }
    }
}
