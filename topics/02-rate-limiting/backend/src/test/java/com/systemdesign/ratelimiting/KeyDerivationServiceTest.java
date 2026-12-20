package com.systemdesign.ratelimiting;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.KeyStrategy;
import com.systemdesign.ratelimiting.model.SendRequestPayload;
import com.systemdesign.ratelimiting.service.KeyDerivationService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class KeyDerivationServiceTest {

    private final KeyDerivationService service = new KeyDerivationService();

    @Test
    void derivesClientIdAndFallbacks() {
        assertEquals("alice-1", service.deriveIdentity(KeyStrategy.CLIENT_ID, new SendRequestPayload(" Alice-1 ", null, null, 1)));
        assertEquals("anon-client", service.deriveIdentity(KeyStrategy.CLIENT_ID, new SendRequestPayload("   ", null, null, 1)));
    }

    @Test
    void masksLongApiKey() {
        String id = service.deriveIdentity(KeyStrategy.API_KEY, new SendRequestPayload(null, "sk_live_1234567890", null, 1));
        assertTrue(id.startsWith("sk_l"));
        assertTrue(id.endsWith("7890"));
        assertFalse(id.contains("123456"));
    }

    @Test
    void derivesIpAddressAndSanitizesSpecialChars() {
        assertEquals("127.0.0.1", service.deriveIdentity(KeyStrategy.IP_ADDRESS, new SendRequestPayload(null, null, null, 1)));
        String sanitized = service.sanitize("bad key / with $ chars!");
        assertEquals("bad_key___with___chars_", sanitized);
    }

    @Test
    void buildsClusterHashTaggedBaseAndWindowedKeys() {
        String base = service.buildBaseKey("rl", Algorithm.SLIDING_WINDOW_COUNTER, KeyStrategy.CLIENT_ID, "user-42");
        assertEquals("rl:swc:{client:user-42}", base);
        assertEquals("rl:swc:{client:user-42}:1700", service.buildWindowedKey(base, 1700L));
    }
}
