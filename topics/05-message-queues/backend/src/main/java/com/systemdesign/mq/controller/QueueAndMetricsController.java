package com.systemdesign.mq.controller;

import com.systemdesign.mq.model.ApiDtos.DlqMessageDto;
import com.systemdesign.mq.model.ApiDtos.DlqPurgeResponse;
import com.systemdesign.mq.model.ApiDtos.DlqReplayRequest;
import com.systemdesign.mq.model.ApiDtos.DlqReplayResponse;
import com.systemdesign.mq.model.ApiDtos.MetricsResponse;
import com.systemdesign.mq.model.ApiDtos.QueueStatsResponse;
import com.systemdesign.mq.service.DlqService;
import com.systemdesign.mq.service.IdempotencyGuard;
import com.systemdesign.mq.service.MetricsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class QueueAndMetricsController {

    private final DlqService dlqService;
    private final MetricsService metricsService;
    private final IdempotencyGuard idempotencyGuard;

    public QueueAndMetricsController(
            DlqService dlqService,
            MetricsService metricsService,
            IdempotencyGuard idempotencyGuard
    ) {
        this.dlqService = dlqService;
        this.metricsService = metricsService;
        this.idempotencyGuard = idempotencyGuard;
    }

    @GetMapping("/dlq")
    public List<DlqMessageDto> inspectDlq() {
        return dlqService.inspectDlq();
    }

    @PostMapping("/dlq/replay")
    public DlqReplayResponse replayDlq(@RequestBody(required = false) DlqReplayRequest request) {
        boolean clearPoison = request == null || !Boolean.FALSE.equals(request.clearPoison());
        return dlqService.replayAll(clearPoison);
    }

    @PostMapping("/dlq/purge")
    public DlqPurgeResponse purgeDlq() {
        return dlqService.purgeDlq();
    }

    @GetMapping("/queues/stats")
    public QueueStatsResponse queueStats() {
        return dlqService.getQueueStats();
    }

    @GetMapping("/metrics")
    public MetricsResponse metrics() {
        return metricsService.snapshot(idempotencyGuard.totalKeys());
    }

    @PostMapping("/metrics/reset")
    public MetricsResponse resetMetrics() {
        metricsService.reset();
        return metricsService.snapshot(idempotencyGuard.totalKeys());
    }
}
