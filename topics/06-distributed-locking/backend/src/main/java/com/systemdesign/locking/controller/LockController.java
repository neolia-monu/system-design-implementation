package com.systemdesign.locking.controller;

import com.systemdesign.locking.dto.ApiDtos.AcquireLockRequest;
import com.systemdesign.locking.dto.ApiDtos.AcquireLockResponse;
import com.systemdesign.locking.dto.ApiDtos.LockStateResponse;
import com.systemdesign.locking.dto.ApiDtos.RedisNodeLocks;
import com.systemdesign.locking.dto.ApiDtos.ReleaseLockRequest;
import com.systemdesign.locking.dto.ApiDtos.ReleaseLockResponse;
import com.systemdesign.locking.dto.ApiDtos.RenewLockRequest;
import com.systemdesign.locking.dto.ApiDtos.RenewLockResponse;
import com.systemdesign.locking.dto.ApiDtos.WriteResourceRequest;
import com.systemdesign.locking.dto.ApiDtos.WriteResourceResponse;
import com.systemdesign.locking.service.DistributedLockService;
import com.systemdesign.locking.service.FencingTokenService;
import com.systemdesign.locking.service.ProtectedResourceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class LockController {

    private final DistributedLockService lockService;
    private final ProtectedResourceService resourceService;
    private final FencingTokenService fencingTokenService;

    public LockController(
            DistributedLockService lockService,
            ProtectedResourceService resourceService,
            FencingTokenService fencingTokenService) {
        this.lockService = lockService;
        this.resourceService = resourceService;
        this.fencingTokenService = fencingTokenService;
    }

    @PostMapping("/locks/acquire")
    public AcquireLockResponse acquire(@Valid @RequestBody AcquireLockRequest request) {
        return lockService.acquire(request.resourceKey(), request.owner(), request.leaseMs());
    }

    @PostMapping("/locks/renew")
    public RenewLockResponse renew(@Valid @RequestBody RenewLockRequest request) {
        return lockService.renew(request.resourceKey(), request.owner(), request.lockValue(), request.leaseMs());
    }

    @PostMapping("/locks/release")
    public ReleaseLockResponse release(@Valid @RequestBody ReleaseLockRequest request) {
        return lockService.release(request.resourceKey(), request.owner(), request.lockValue());
    }

    @PostMapping("/resources/write")
    public ResponseEntity<WriteResourceResponse> writeResource(@Valid @RequestBody WriteResourceRequest request) {
        WriteResourceResponse response = resourceService.write(
                request.resourceKey(),
                request.owner(),
                request.fencingToken(),
                request.value()
        );
        if (!response.accepted()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(response);
        }
        return ResponseEntity.ok(response);
    }

    @GetMapping("/locks/state")
    public LockStateResponse state() {
        List<RedisNodeLocks> nodes = lockService.inspectAllNodes();
        int activeKeys = (int) nodes.stream()
                .flatMap(n -> n.locks().stream())
                .map(entry -> entry.key())
                .distinct()
                .count();
        return new LockStateResponse(
                nodes,
                resourceService.listResources(),
                resourceService.listRecentHistory(),
                fencingTokenService.peekNextToken(),
                activeKeys,
                Instant.now()
        );
    }
}
