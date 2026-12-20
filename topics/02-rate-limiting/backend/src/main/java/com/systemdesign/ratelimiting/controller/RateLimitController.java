package com.systemdesign.ratelimiting.controller;

import com.systemdesign.ratelimiting.model.RateLimitDecisionResponse;
import com.systemdesign.ratelimiting.model.SendRequestPayload;
import com.systemdesign.ratelimiting.service.RateLimiterEngine;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/requests")
public class RateLimitController {

    private final RateLimiterEngine engine;

    public RateLimitController(RateLimiterEngine engine) {
        this.engine = engine;
    }

    @PostMapping("/send")
    public ResponseEntity<RateLimitDecisionResponse> send(
            @Valid @RequestBody(required = false) SendRequestPayload payload
    ) {
        SendRequestPayload effective = payload != null
                ? payload
                : new SendRequestPayload(null, null, null, 1);
        RateLimitDecisionResponse decision = engine.evaluate(effective);

        HttpHeaders headers = new HttpHeaders();
        decision.headers().forEach(headers::add);

        HttpStatus status = decision.allowed() ? HttpStatus.OK : HttpStatus.TOO_MANY_REQUESTS;
        return new ResponseEntity<>(decision, headers, status);
    }
}
