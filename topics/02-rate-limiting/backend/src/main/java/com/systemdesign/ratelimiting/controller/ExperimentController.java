package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryAttackRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.BoundaryAttackResponse;
import com.systemdesign.ratelimiting.model.ExperimentModels.BurstRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.BurstResponse;
import com.systemdesign.ratelimiting.model.ExperimentModels.CompareRequest;
import com.systemdesign.ratelimiting.model.ExperimentModels.CompareResponse;
import com.systemdesign.ratelimiting.service.ExperimentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/experiments")
public class ExperimentController {

    private final ExperimentService experimentService;

    public ExperimentController(ExperimentService experimentService) {
        this.experimentService = experimentService;
    }

    @PostMapping("/burst")
    public ResponseEntity<BurstResponse> burst(
            @Valid @RequestBody(required = false) BurstRequest request
    ) {
        BurstRequest effective = request != null ? request : new BurstRequest(null, null);
        return ResponseEntity.ok(experimentService.runBurst(effective));
    }

    @PostMapping("/boundary-attack")
    public ResponseEntity<BoundaryAttackResponse> boundaryAttack(
            @Valid @RequestBody(required = false) BoundaryAttackRequest request
    ) {
        BoundaryAttackRequest effective = request != null ? request : new BoundaryAttackRequest(null, null);
        return ResponseEntity.ok(experimentService.runBoundaryAttack(effective));
    }

    @PostMapping("/compare")
    public ResponseEntity<CompareResponse> compare(
            @Valid @RequestBody(required = false) CompareRequest request
    ) {
        CompareRequest effective = request != null ? request : new CompareRequest(null, null, null);
        return ResponseEntity.ok(experimentService.runCompare(effective));
    }
}
