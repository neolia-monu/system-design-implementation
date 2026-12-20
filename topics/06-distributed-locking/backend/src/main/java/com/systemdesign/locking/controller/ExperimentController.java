package com.systemdesign.locking.controller;

import com.systemdesign.locking.dto.ApiDtos.ContentionExperimentRequest;
import com.systemdesign.locking.dto.ApiDtos.ContentionExperimentResponse;
import com.systemdesign.locking.dto.ApiDtos.GcPauseExperimentRequest;
import com.systemdesign.locking.dto.ApiDtos.GcPauseExperimentResponse;
import com.systemdesign.locking.dto.ApiDtos.QuorumPartitionRequest;
import com.systemdesign.locking.dto.ApiDtos.QuorumPartitionResponse;
import com.systemdesign.locking.service.ExperimentService;
import jakarta.validation.Valid;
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

    @PostMapping("/gc-pause-split-brain")
    public GcPauseExperimentResponse gcPauseSplitBrain(
            @Valid @RequestBody(required = false) GcPauseExperimentRequest request) {
        String key = request != null ? request.resourceKey() : null;
        Long leaseMs = request != null ? request.leaseMs() : null;
        return experimentService.runGcPauseSplitBrain(key, leaseMs);
    }

    @PostMapping("/contention")
    public ContentionExperimentResponse contention(
            @Valid @RequestBody(required = false) ContentionExperimentRequest request) {
        String key = request != null ? request.resourceKey() : null;
        Integer workers = request != null ? request.workers() : null;
        return experimentService.runContentionRace(key, workers);
    }

    @PostMapping("/quorum-partition")
    public QuorumPartitionResponse quorumPartition(@Valid @RequestBody QuorumPartitionRequest request) {
        return experimentService.runQuorumPartition(request.partitionCount());
    }
}
