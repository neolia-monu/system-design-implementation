package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.FailoverExperimentRequest;
import com.systemdesign.loadbalancing.dto.FailoverExperimentResponse;
import com.systemdesign.loadbalancing.dto.SkewDemoRequest;
import com.systemdesign.loadbalancing.dto.SkewDemoResponse;
import com.systemdesign.loadbalancing.dto.TrafficBurstRequest;
import com.systemdesign.loadbalancing.dto.TrafficBurstResponse;
import com.systemdesign.loadbalancing.service.ExperimentService;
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

    @PostMapping("/traffic-burst")
    public TrafficBurstResponse trafficBurst(@Valid @RequestBody TrafficBurstRequest request) {
        return experimentService.runTrafficBurst(request);
    }

    @PostMapping("/failover")
    public FailoverExperimentResponse failover(@Valid @RequestBody FailoverExperimentRequest request) {
        return experimentService.runFailover(request);
    }

    @PostMapping("/skew-demo")
    public SkewDemoResponse skewDemo(@Valid @RequestBody SkewDemoRequest request) {
        return experimentService.runSkewDemo(request);
    }
}
