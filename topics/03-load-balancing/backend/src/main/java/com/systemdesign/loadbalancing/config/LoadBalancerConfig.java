package com.systemdesign.loadbalancing.config;

import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.circuitbreaker.resilience4j.Resilience4JCircuitBreakerFactory;
import org.springframework.cloud.circuitbreaker.resilience4j.Resilience4JConfigBuilder;
import org.springframework.cloud.client.circuitbreaker.Customizer;
import org.springframework.cloud.loadbalancer.annotation.LoadBalancerClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Configuration
@LoadBalancerClient(name = UpstreamLoadBalancerConfig.SERVICE_ID, configuration = UpstreamLoadBalancerConfig.class)
public class LoadBalancerConfig {

    @Value("${lb.upstream.connect-timeout-ms:1500}")
    private int connectTimeoutMs;

    @Value("${lb.upstream.read-timeout-ms:3000}")
    private int readTimeoutMs;

    @Value("${lb.circuit-breaker.sliding-window-size:6}")
    private int slidingWindowSize;

    @Value("${lb.circuit-breaker.minimum-number-of-calls:3}")
    private int minimumNumberOfCalls;

    @Value("${lb.circuit-breaker.failure-rate-threshold:50}")
    private float failureRateThreshold;

    @Value("${lb.circuit-breaker.wait-duration-in-open-state-seconds:10}")
    private long waitDurationInOpenSeconds;

    @Value("${lb.circuit-breaker.permitted-calls-in-half-open-state:2}")
    private int permittedCallsInHalfOpen;

    @Bean
    public RestClient upstreamRestClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(connectTimeoutMs));
        requestFactory.setReadTimeout(Duration.ofMillis(readTimeoutMs));
        return RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    @Bean
    public CircuitBreakerConfig defaultResilience4jCircuitBreakerConfig() {
        return CircuitBreakerConfig.custom()
                .slidingWindowType(CircuitBreakerConfig.SlidingWindowType.COUNT_BASED)
                .slidingWindowSize(slidingWindowSize)
                .minimumNumberOfCalls(minimumNumberOfCalls)
                .failureRateThreshold(failureRateThreshold)
                .waitDurationInOpenState(Duration.ofSeconds(waitDurationInOpenSeconds))
                .permittedNumberOfCallsInHalfOpenState(permittedCallsInHalfOpen)
                .automaticTransitionFromOpenToHalfOpenEnabled(true)
                .build();
    }

    @Bean
    public Customizer<Resilience4JCircuitBreakerFactory> defaultCircuitBreakerCustomizer(
            CircuitBreakerConfig defaultResilience4jCircuitBreakerConfig,
            CircuitBreakerRegistry circuitBreakerRegistry) {
        return factory -> {
            factory.configureCircuitBreakerRegistry(circuitBreakerRegistry);
            factory.configureDefault(id -> new Resilience4JConfigBuilder(id)
                    .circuitBreakerConfig(defaultResilience4jCircuitBreakerConfig)
                    .build());
        };
    }

    @Bean
    public CircuitBreakerRegistry circuitBreakerRegistry(CircuitBreakerConfig defaultResilience4jCircuitBreakerConfig) {
        return CircuitBreakerRegistry.of(defaultResilience4jCircuitBreakerConfig);
    }
}
