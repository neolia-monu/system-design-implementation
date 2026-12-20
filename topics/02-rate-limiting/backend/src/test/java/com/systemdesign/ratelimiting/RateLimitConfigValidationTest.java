package com.systemdesign.ratelimiting;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.KeyStrategy;
import com.systemdesign.ratelimiting.model.RateLimitConfig;
import com.systemdesign.ratelimiting.service.RateLimitConfigService;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RateLimitConfigValidationTest {

    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            validator = factory.getValidator();
        }
    }

    @Test
    void defaultsAreValid() {
        RateLimitConfig defaults = RateLimitConfig.defaults();
        Set<ConstraintViolation<RateLimitConfig>> violations = validator.validate(defaults);
        assertTrue(violations.isEmpty(), "Expected default config to be valid");
        assertTrue(defaults.enabled());
        assertEquals(Algorithm.TOKEN_BUCKET, defaults.algorithm());
    }

    @Test
    void rejectsOutOfRangeCapacityAndWindowAndRefillRate() {
        RateLimitConfig bad = new RateLimitConfig(true, Algorithm.FIXED_WINDOW, 0, 5000, 0.0, null, true);
        Set<ConstraintViolation<RateLimitConfig>> violations = validator.validate(bad);
        assertFalse(violations.isEmpty());
        assertTrue(violations.size() >= 4);
    }

    @Test
    void configServiceStoresAndUpdatesConfig() {
        RateLimitConfigService service = new RateLimitConfigService();
        assertEquals(Algorithm.TOKEN_BUCKET, service.getConfig().algorithm());

        RateLimitConfig next = new RateLimitConfig(
                false, Algorithm.SLIDING_WINDOW_LOG, 25, 30, 5.0, KeyStrategy.API_KEY, false
        );
        RateLimitConfig saved = service.updateConfig(next);
        assertEquals(next, saved);
        assertEquals(next, service.getConfig());
        assertFalse(service.getConfig().enabled());
        assertFalse(service.getConfig().failOpen());
    }
}
