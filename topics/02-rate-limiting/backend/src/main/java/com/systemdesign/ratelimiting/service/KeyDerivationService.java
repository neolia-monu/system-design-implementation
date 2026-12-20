package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.KeyStrategy;
import com.systemdesign.ratelimiting.model.SendRequestPayload;
import org.springframework.stereotype.Service;

@Service
public class KeyDerivationService {

    public String deriveIdentity(KeyStrategy strategy, SendRequestPayload payload) {
        String raw = switch (strategy) {
            case CLIENT_ID -> payload.clientId() != null && !payload.clientId().isBlank()
                    ? payload.clientId()
                    : "anon-client";
            case API_KEY -> payload.apiKey() != null && !payload.apiKey().isBlank()
                    ? maskApiKey(payload.apiKey())
                    : "missing-key";
            case IP_ADDRESS -> payload.ipAddress() != null && !payload.ipAddress().isBlank()
                    ? payload.ipAddress()
                    : "127.0.0.1";
        };
        return sanitize(raw);
    }

    /**
     * Derives a Redis key using Cluster hash tags `{...}` so multi-key algorithms
     * (like Sliding Window Counter) always co-locate prev/curr keys on the same shard.
     */
    public String buildBaseKey(String namespace, Algorithm algorithm, KeyStrategy strategy, String identity) {
        String stratTag = switch (strategy) {
            case CLIENT_ID -> "client";
            case API_KEY -> "apikey";
            case IP_ADDRESS -> "ip";
        };
        return String.format("%s:%s:{%s:%s}", namespace, algorithm.getPrefix(), stratTag, sanitize(identity));
    }

    public String buildWindowedKey(String baseKey, long windowId) {
        return baseKey + ":" + windowId;
    }

    public String sanitize(String input) {
        String trimmed = input == null ? "default" : input.trim().toLowerCase();
        String cleaned = trimmed.replaceAll("[^a-z0-9._:-]", "_");
        if (cleaned.isEmpty()) {
            return "default";
        }
        return cleaned.length() > 64 ? cleaned.substring(0, 64) : cleaned;
    }

    private String maskApiKey(String apiKey) {
        String trimmed = apiKey.trim();
        if (trimmed.length() <= 6) {
            return trimmed;
        }
        return trimmed.substring(0, 4) + "..." + trimmed.substring(trimmed.length() - 4);
    }
}
