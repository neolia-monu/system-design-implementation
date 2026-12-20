package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.model.LuaScriptMetadata;
import com.systemdesign.ratelimiting.model.RedisKeyInfo.RedisKeysResponse;
import com.systemdesign.ratelimiting.service.LuaScriptCatalog;
import com.systemdesign.ratelimiting.service.RedisInspectorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/redis")
public class RedisInspectorController {

    private final RedisInspectorService inspectorService;
    private final LuaScriptCatalog scriptCatalog;

    public RedisInspectorController(RedisInspectorService inspectorService, LuaScriptCatalog scriptCatalog) {
        this.inspectorService = inspectorService;
        this.scriptCatalog = scriptCatalog;
    }

    @GetMapping("/keys")
    public ResponseEntity<RedisKeysResponse> keys() {
        return ResponseEntity.ok(inspectorService.inspectKeys());
    }

    @GetMapping("/scripts")
    public ResponseEntity<List<LuaScriptMetadata>> scripts() {
        return ResponseEntity.ok(scriptCatalog.getAllMetadata());
    }

    @PostMapping("/flush")
    public ResponseEntity<Map<String, Object>> flush() {
        int deleted = inspectorService.flushLabKeys();
        return ResponseEntity.ok(Map.of(
                "flushed", true,
                "deletedKeys", deleted
        ));
    }
}
