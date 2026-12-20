package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.BenchmarkRequest;
import com.systemdesign.caching.dto.BenchmarkResponse;
import com.systemdesign.caching.dto.PenetrationRequest;
import com.systemdesign.caching.dto.PenetrationResponse;
import com.systemdesign.caching.dto.StampedeRequest;
import com.systemdesign.caching.dto.StampedeResponse;
import com.systemdesign.caching.service.ExperimentService;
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

    @PostMapping("/stampede")
    public StampedeResponse runStampede(@RequestBody(required = false) StampedeRequest request) {
        return experimentService.runStampede(request);
    }

    @PostMapping("/penetration")
    public PenetrationResponse runPenetration(@RequestBody(required = false) PenetrationRequest request) {
        return experimentService.runPenetration(request);
    }

    @PostMapping("/benchmark")
    public BenchmarkResponse runBenchmark(@RequestBody(required = false) BenchmarkRequest request) {
        return experimentService.runBenchmark(request);
    }
}
