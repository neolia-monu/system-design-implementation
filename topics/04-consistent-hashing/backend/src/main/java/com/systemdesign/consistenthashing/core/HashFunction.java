package com.systemdesign.consistenthashing.core;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Deterministic unsigned 32-bit hash over [0, 2^32 - 1] using SHA-256.
 * Zero external dependencies, uniform avalanche across the full hash ring.
 */
public final class HashFunction {

    public static final long RING_SIZE = 1L << 32; // 4,294,967,296
    public static final long MAX_HASH = RING_SIZE - 1L;

    private HashFunction() {
    }

    public static long hash32(String input) {
        String safe = input == null ? "" : input;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(safe.getBytes(StandardCharsets.UTF_8));
            return ((digest[0] & 0xFFL) << 24)
                    | ((digest[1] & 0xFFL) << 16)
                    | ((digest[2] & 0xFFL) << 8)
                    | (digest[3] & 0xFFL);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public static double toAngleDegrees(long hashValue) {
        long clamped = Math.floorMod(hashValue, RING_SIZE);
        double degrees = (clamped / (double) RING_SIZE) * 360.0;
        return Math.round(degrees * 100.0) / 100.0;
    }

    public static double clockwiseDistanceDegrees(double fromAngle, double toAngle) {
        double diff = toAngle - fromAngle;
        if (diff < 0.0) {
            diff += 360.0;
        }
        return Math.round(diff * 100.0) / 100.0;
    }
}
