package com.erp.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Worker định kỳ quét bảng outbox_events để đẩy các event chưa gửi (PENDING/FAILED) lên RabbitMQ.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OutboxRelayScheduler {

    public static final int MAX_OUTBOX_RETRIES = 5;
    private static final int BATCH_SIZE = 50;

    private final OutboxEventRepository outboxEventRepository;
    private final RabbitTemplate rabbitTemplate;

    private final ObjectMapper objectMapper = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
            .build();

    @Value("${erp.rabbitmq.enabled:true}")
    private boolean rabbitMqEnabled;

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public int relayPendingEvents() {
        if (!rabbitMqEnabled) {
            return 0;
        }
        return relayBatch(outboxEventRepository.findRelayCandidates(
                MAX_OUTBOX_RETRIES, PageRequest.of(0, BATCH_SIZE)));
    }

    @Transactional
    public int forceRelayAllUnpublished() {
        if (!rabbitMqEnabled) {
            return 0;
        }
        return relayBatch(outboxEventRepository.findAllUnpublishedForManualRelay(
                PageRequest.of(0, BATCH_SIZE)));
    }

    private int relayBatch(List<OutboxEvent> candidates) {
        if (candidates.isEmpty()) {
            return 0;
        }
        int sentCount = 0;
        for (OutboxEvent outbox : candidates) {
            if (tryPublishOutbox(outbox)) {
                sentCount++;
            }
        }
        return sentCount;
    }

    public boolean tryPublishOutbox(OutboxEvent outbox) {
        if (!rabbitMqEnabled) {
            return false;
        }
        try {
            OrderNotificationEvent event = objectMapper.readValue(outbox.getPayloadJson(), OrderNotificationEvent.class);
            rabbitTemplate.convertAndSend(RabbitMqConfig.ORDER_EXCHANGE, outbox.getRoutingKey(), event);
            outbox.setStatus("SENT");
            outbox.setSentAt(LocalDateTime.now());
            outbox.setLastError(null);
            outboxEventRepository.save(outbox);
            log.info("[OUTBOX] Đã đẩy event [{}] ({}) lên RabbitMQ thành công",
                    outbox.getEventId(), outbox.getAggregateId());
            return true;
        } catch (Exception ex) {
            outbox.setRetryCount(outbox.getRetryCount() + 1);
            outbox.setStatus("FAILED");
            String msg = ex.getMessage() != null ? ex.getMessage() : "Unknown RabbitMQ error";
            outbox.setLastError(msg.length() > 450 ? msg.substring(0, 450) : msg);
            outboxEventRepository.save(outbox);
            log.warn("[OUTBOX] Đẩy event [{}] thất bại (lần #{}): {}",
                    outbox.getEventId(), outbox.getRetryCount(), msg);
            return false;
        }
    }
}
