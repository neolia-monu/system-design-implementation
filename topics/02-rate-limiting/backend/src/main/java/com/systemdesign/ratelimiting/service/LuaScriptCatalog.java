package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.LuaScriptMetadata;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Service
public class LuaScriptCatalog {

    private final Map<Algorithm, DefaultRedisScript<List>> scripts = new EnumMap<>(Algorithm.class);
    private final Map<Algorithm, LuaScriptMetadata> metadata = new EnumMap<>(Algorithm.class);

    public LuaScriptCatalog() {
        for (Algorithm algorithm : Algorithm.values()) {
            String path = "scripts/" + algorithm.getScriptFile();
            String source = loadScriptSource(path);
            DefaultRedisScript<List> redisScript = new DefaultRedisScript<>();
            redisScript.setScriptText(source);
            redisScript.setResultType(List.class);

            String sha1 = computeSha1(source);
            scripts.put(algorithm, redisScript);
            metadata.put(algorithm, new LuaScriptMetadata(
                    algorithm,
                    algorithm.getDisplayName(),
                    algorithm.getScriptFile(),
                    algorithm.getRedisDataType(),
                    algorithm.getTimeComplexity(),
                    algorithm.getSpaceComplexity(),
                    sha1,
                    buildKeyPattern(algorithm),
                    algorithm.getDescription(),
                    algorithm.getPros(),
                    algorithm.getCons(),
                    algorithm.isBoundarySafe(),
                    algorithm.getBurstHandling(),
                    source
            ));
        }
    }

    public DefaultRedisScript<List> getScript(Algorithm algorithm) {
        return scripts.get(algorithm);
    }

    public LuaScriptMetadata getMetadata(Algorithm algorithm) {
        return metadata.get(algorithm);
    }

    public List<LuaScriptMetadata> getAllMetadata() {
        return Arrays.stream(Algorithm.values())
                .map(metadata::get)
                .toList();
    }

    private String buildKeyPattern(Algorithm algorithm) {
        return switch (algorithm) {
            case FIXED_WINDOW, SLIDING_WINDOW_COUNTER ->
                    "rl:" + algorithm.getPrefix() + ":{strategy:id}:<windowId>";
            default ->
                    "rl:" + algorithm.getPrefix() + ":{strategy:id}";
        };
    }

    private String loadScriptSource(String classpathPath) {
        ClassPathResource resource = new ClassPathResource(classpathPath);
        try (InputStream is = resource.getInputStream()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load Lua script from classpath: " + classpathPath, e);
        }
    }

    private String computeSha1(String source) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(source.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-1 unavailable", e);
        }
    }
}
