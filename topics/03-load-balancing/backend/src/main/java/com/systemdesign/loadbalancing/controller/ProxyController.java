package com.systemdesign.loadbalancing.controller;

import com.systemdesign.loadbalancing.dto.ProxyRequest;
import com.systemdesign.loadbalancing.dto.ProxyTraceResponse;
import com.systemdesign.loadbalancing.service.ProxyService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/proxy")
public class ProxyController {

    private final ProxyService proxyService;

    public ProxyController(ProxyService proxyService) {
        this.proxyService = proxyService;
    }

    @PostMapping("/request")
    public ProxyTraceResponse forward(@RequestBody(required = false) ProxyRequest request) {
        return proxyService.forward(request);
    }
}
