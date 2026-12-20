package com.systemdesign.sharding.controller;

import com.systemdesign.sharding.model.ReplicationLagTestRequest;
import com.systemdesign.sharding.model.ReplicationLagTestResponse;
import com.systemdesign.sharding.model.SkewTestRequest;
import com.systemdesign.sharding.model.SkewTestResponse;
import com.systemdesign.sharding.service.ExperimentService;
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

    @PostMapping("/skew-test")
    public SkewTestResponse runSkewTest(@Valid @RequestBody SkewTestRequest request) {
        return experimentService.runSkewTest(request);
    }

    @PostMapping("/replication-lag")
    public ReplicationLagTestResponse runReplicationLagTest(@Valid @RequestBody ReplicationLagTestRequest request) {
        return experimentService.runReplicationLagTest(request);
    }
}
