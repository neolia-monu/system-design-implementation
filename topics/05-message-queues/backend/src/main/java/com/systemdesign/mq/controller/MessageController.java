package com.systemdesign.mq.controller;

import com.systemdesign.mq.model.ApiDtos.BurstRequest;
import com.systemdesign.mq.model.ApiDtos.BurstResponse;
import com.systemdesign.mq.model.ApiDtos.FanoutDeliveryDto;
import com.systemdesign.mq.model.ApiDtos.MessageRecordDto;
import com.systemdesign.mq.model.ApiDtos.PublishDuplicateRequest;
import com.systemdesign.mq.model.ApiDtos.PublishRequest;
import com.systemdesign.mq.model.MessageStatus;
import com.systemdesign.mq.repository.FanoutDeliveryRepository;
import com.systemdesign.mq.repository.MessageRecordRepository;
import com.systemdesign.mq.service.MessagePublisherService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class MessageController {

    private final MessagePublisherService publisherService;
    private final MessageRecordRepository messageRepository;
    private final FanoutDeliveryRepository fanoutRepository;

    public MessageController(
            MessagePublisherService publisherService,
            MessageRecordRepository messageRepository,
            FanoutDeliveryRepository fanoutRepository
    ) {
        this.publisherService = publisherService;
        this.messageRepository = messageRepository;
        this.fanoutRepository = fanoutRepository;
    }

    @PostMapping("/messages/publish")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public MessageRecordDto publish(@RequestBody(required = false) PublishRequest request) {
        PublishRequest effective = request != null
                ? request
                : new PublishRequest(null, null, null, false);
        return publisherService.publish(effective);
    }

    @PostMapping("/messages/publish-duplicate")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public MessageRecordDto publishDuplicate(@Valid @RequestBody PublishDuplicateRequest request) {
        return publisherService.publishDuplicate(request.messageId());
    }

    @PostMapping("/experiments/burst")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public BurstResponse sendBurst(@Valid @RequestBody BurstRequest request) {
        return publisherService.sendBurst(request);
    }

    @GetMapping("/messages")
    public List<MessageRecordDto> listMessages(
            @RequestParam(required = false) MessageStatus status,
            @RequestParam(defaultValue = "100") int limit
    ) {
        int capped = Math.max(1, Math.min(200, limit));
        var page = PageRequest.of(0, capped);
        var rows = status != null
                ? messageRepository.findByStatusOrderByCreatedAtDesc(status, page)
                : messageRepository.findAllByOrderByCreatedAtDesc(page);
        return rows.stream().map(MessageRecordDto::from).toList();
    }

    @GetMapping("/fanout-deliveries")
    public List<FanoutDeliveryDto> listFanoutDeliveries(
            @RequestParam(defaultValue = "100") int limit
    ) {
        int capped = Math.max(1, Math.min(200, limit));
        return fanoutRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, capped))
                .stream()
                .map(FanoutDeliveryDto::from)
                .toList();
    }
}
