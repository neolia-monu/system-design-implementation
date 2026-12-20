package com.systemdesign.sharding.controller;

import com.systemdesign.sharding.model.CreateOrderRequest;
import com.systemdesign.sharding.model.CreateOrderResponse;
import com.systemdesign.sharding.model.LookupResponse;
import com.systemdesign.sharding.model.ScatterGatherResponse;
import com.systemdesign.sharding.model.ShardsOverviewResponse;
import com.systemdesign.sharding.service.OrderShardingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class OrderAndShardController {

    private final OrderShardingService orderService;

    public OrderAndShardController(OrderShardingService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public CreateOrderResponse createOrder(@Valid @RequestBody CreateOrderRequest request) {
        return orderService.createOrder(request);
    }

    @GetMapping("/orders/lookup")
    public LookupResponse lookupOrder(
            @RequestParam String orderId,
            @RequestParam(required = false) Long userId,
            @RequestParam(defaultValue = "US") String region
    ) {
        return orderService.lookupOrder(orderId, userId, region);
    }

    @GetMapping("/orders/scatter-gather")
    public ScatterGatherResponse scatterGather(
            @RequestParam(defaultValue = "ALL") String region,
            @RequestParam(defaultValue = "20") int limit
    ) {
        return orderService.scatterGather(region, limit);
    }

    @GetMapping("/shards/overview")
    public ShardsOverviewResponse overview() {
        return orderService.getOverview();
    }

    @PostMapping("/shards/reset")
    public Map<String, Object> resetShards() {
        orderService.resetAllShards();
        return Map.of("reset", true, "timestamp", Instant.now());
    }
}
