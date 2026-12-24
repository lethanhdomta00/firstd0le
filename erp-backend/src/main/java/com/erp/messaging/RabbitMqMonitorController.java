package com.erp.messaging;

import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * API quản trị & thực hành RabbitMQ: xem danh sách message lỗi (DLQ), replay và bắn test event.
 */
@RestController
@RequestMapping("/api/admin/rabbitmq")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class RabbitMqMonitorController {

    private final FailedQueueMessageRepository failedQueueMessageRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final OutboxRelayScheduler outboxRelayScheduler;
    private final OrderEventProducer orderEventProducer;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @GetMapping("/dlq-messages")
    public ResponseEntity<Page<FailedQueueMessage>> listDlqMessages(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize);
        if (status != null && !status.isBlank()) {
            return ResponseEntity.ok(failedQueueMessageRepository.findByStatusOrderByCreatedAtDesc(status.trim(), pageable));
        }
        return ResponseEntity.ok(failedQueueMessageRepository.findAllByOrderByCreatedAtDesc(pageable));
    }

    @PostMapping("/dlq-messages/{id}/replay")
    public ResponseEntity<?> replayDlqMessage(@PathVariable Long id) {
        FailedQueueMessage failed = failedQueueMessageRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bản ghi DLQ #" + id));

        try {
            OrderNotificationEvent event = objectMapper.readValue(failed.getPayloadJson(), OrderNotificationEvent.class);
            event.setSimulateFailure(false);
            orderEventProducer.sendEvent(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY, event);

            failed.setStatus("REPLAYED");
            failed.setReplayedAt(LocalDateTime.now());
            failedQueueMessageRepository.save(failed);

            return ResponseEntity.ok(Map.of(
                    "message", "Đã đẩy lại event vào RabbitMQ thành công!",
                    "eventId", event.getEventId(),
                    "status", failed.getStatus()
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Lỗi parse payload để replay: " + ex.getMessage()
            ));
        }
    }

    @PostMapping("/test-publish")
    public ResponseEntity<Map<String, Object>> testPublish(
            @RequestParam(defaultValue = "ORD-DEMO-001") String orderCode,
            @RequestParam(defaultValue = "false") boolean simulateFailure) {
        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId(UUID.randomUUID().toString())
                .eventType("TEST")
                .orderId(0L)
                .orderCode(orderCode)
                .customerName("Khách hàng Demo RabbitMQ")
                .customerPhone("0900000000")
                .totalAmount(new BigDecimal("1500000"))
                .status("PENDING")
                .triggeredBy("admin-test")
                .occurredAt(LocalDateTime.now().toString())
                .simulateFailure(simulateFailure)
                .build();

        orderEventProducer.sendEvent(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY, event);

        return ResponseEntity.accepted().body(Map.of(
                "message", simulateFailure
                        ? "Đã bắn event giả lập lỗi! Theo dõi Retry Queue -> DLQ trên RabbitMQ UI (port 15672)."
                        : "Đã bắn event test vào RabbitMQ Exchange thành công!",
                "eventId", event.getEventId(),
                "simulateFailure", simulateFailure
        ));
    }

    @GetMapping("/processed-events")
    public ResponseEntity<Page<ProcessedEvent>> listProcessedEvents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        return ResponseEntity.ok(processedEventRepository.findAllByOrderByProcessedAtDesc(PageRequest.of(Math.max(page, 0), safeSize)));
    }

    @PostMapping("/test-duplicate")
    public ResponseEntity<Map<String, Object>> testDuplicateIdempotency(
            @RequestParam(defaultValue = "ORD-DUP-001") String orderCode) {
        String sharedEventId = "dup-" + UUID.randomUUID();
        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId(sharedEventId)
                .eventType("IDEMPOTENCY_TEST")
                .orderId(0L)
                .orderCode(orderCode)
                .customerName("Khách hàng Test Idempotency")
                .customerPhone("0900000000")
                .totalAmount(new BigDecimal("990000"))
                .status("PENDING")
                .triggeredBy("admin-idempotency-test")
                .occurredAt(LocalDateTime.now().toString())
                .simulateFailure(false)
                .build();

        // Cố tình bắn 2 lần cùng 1 eventId để kiểm chứng Consumer chỉ xử lý đúng 1 lần
        orderEventProducer.sendEvent(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY, event);
        orderEventProducer.sendEvent(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY, event);

        return ResponseEntity.accepted().body(Map.of(
                "message", "Đã bắn 2 message TRÙNG eventId [" + sharedEventId + "]. Telegram sẽ chỉ nổ ĐÚNG 1 TIN!",
                "eventId", sharedEventId
        ));
    }

    @GetMapping("/outbox-events")
    public ResponseEntity<Page<OutboxEvent>> listOutboxEvents(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize);
        if (status != null && !status.isBlank()) {
            return ResponseEntity.ok(outboxEventRepository.findByStatusOrderByCreatedAtDesc(status.trim(), pageable));
        }
        return ResponseEntity.ok(outboxEventRepository.findAllByOrderByCreatedAtDesc(pageable));
    }

    @PostMapping("/outbox-relay")
    public ResponseEntity<Map<String, Object>> triggerOutboxRelay() {
        int sentCount = outboxRelayScheduler.forceRelayAllUnpublished();
        return ResponseEntity.ok(Map.of(
                "message", sentCount > 0
                        ? "Đã đẩy bù thành công " + sentCount + " Outbox event lên RabbitMQ!"
                        : "Không có Outbox event nào đang chờ (PENDING/FAILED).",
                "sentCount", sentCount
        ));
    }
}
