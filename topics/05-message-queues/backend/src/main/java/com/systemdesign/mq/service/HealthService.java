package com.systemdesign.mq.service;

import com.systemdesign.mq.model.ApiDtos.HealthResponse;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.cloud.client.circuitbreaker.CircuitBreakerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class HealthService {

    private final RabbitTemplate rabbitTemplate;
    private final JdbcTemplate jdbcTemplate;
    private final CircuitBreakerFactory<?, ?> circuitBreakerFactory;

    public HealthService(
            RabbitTemplate rabbitTemplate,
            JdbcTemplate jdbcTemplate,
            CircuitBreakerFactory<?, ?> circuitBreakerFactory
    ) {
        this.rabbitTemplate = rabbitTemplate;
        this.jdbcTemplate = jdbcTemplate;
        this.circuitBreakerFactory = circuitBreakerFactory;
    }

    public HealthResponse checkHealth() {
        String rabbitStatus = circuitBreakerFactory.create("rabbitmq-health").run(
                () -> {
                    Boolean ok = rabbitTemplate.execute(channel -> channel.isOpen());
                    return Boolean.TRUE.equals(ok) ? "UP" : "DOWN";
                },
                throwable -> "DOWN"
        );

        String pgStatus = circuitBreakerFactory.create("postgres-health").run(
                () -> {
                    Integer res = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
                    return (res != null && res == 1) ? "UP" : "DOWN";
                },
                throwable -> "DOWN"
        );

        String overall = ("UP".equals(rabbitStatus) && "UP".equals(pgStatus)) ? "UP" : "DEGRADED";
        return new HealthResponse(overall, rabbitStatus, pgStatus, Instant.now());
    }
}
