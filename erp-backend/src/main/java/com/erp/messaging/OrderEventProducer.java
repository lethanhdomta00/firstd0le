package com.erp.messaging;

import com.erp.order.dto.OrderDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Producer đẩy sự kiện đơn hàng theo Transactional Outbox Pattern:
 * Lưu OutboxEvent trong cùng DB Transaction với đơn hàng, sau khi commit mới đẩy lên RabbitMQ.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class OrderEventProducer {

    private final RabbitTemplate rabbitTemplate;
    private final OutboxEventRepository outboxEventRepository;
    private final OutboxRelayScheduler outboxRelayScheduler;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${erp.rabbitmq.enabled:true}")
    private boolean rabbitMqEnabled;

    public void publishOrderEvent(String eventType, OrderDto order, String triggeredBy) {
        if (order == null) {
            return;
        }
        String eventId = UUID.randomUUID().toString();
        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId(eventId)
                .eventType(eventType)
                .orderId(order.getId())
                .orderCode(order.getOrderCode())
                .customerName(order.getCustomerName())
                .customerPhone(order.getCustomerPhone())
                .totalAmount(order.getTotalAmount())
                .status(order.getStatus() != null ? order.getStatus().name() : null)
                .triggeredBy(triggeredBy)
                .occurredAt(LocalDateTime.now().toString())
                .simulateFailure(false)
                .build();

        String routingKey = "CREATED".equalsIgnoreCase(eventType)
                ? RabbitMqConfig.ORDER_CREATED_ROUTING_KEY
                : RabbitMqConfig.ORDER_STATUS_ROUTING_KEY;

        String payloadJson;
        try {
            payloadJson = objectMapper.writeValueAsString(event);
        } catch (Exception ex) {
            log.warn("Lỗi serialize OutboxEvent [{}]: {}", eventId, ex.getMessage());
            sendEvent(routingKey, event);
            return;
        }

        OutboxEvent outbox = outboxEventRepository.save(OutboxEvent.builder()
                .eventId(eventId)
                .aggregateType("ORDER")
                .aggregateId(order.getOrderCode())
                .routingKey(routingKey)
                .payloadJson(payloadJson)
                .status("PENDING")
                .retryCount(0)
                .createdAt(LocalDateTime.now())
                .build());

        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    outboxRelayScheduler.tryPublishOutbox(outbox);
                }
            });
        } else {
            outboxRelayScheduler.tryPublishOutbox(outbox);
        }
    }

    public void sendEvent(String routingKey, OrderNotificationEvent event) {
        if (!rabbitMqEnabled) {
            log.debug("RabbitMQ đang tắt (erp.rabbitmq.enabled=false). Bỏ qua publish event {}", event.getEventId());
            return;
        }
        try {
            rabbitTemplate.convertAndSend(RabbitMqConfig.ORDER_EXCHANGE, routingKey, event);
            log.info("Đã đẩy event [{}] ({}) cho đơn [{}] vào RabbitMQ exchange [{}]",
                    event.getEventId(), event.getEventType(), event.getOrderCode(), RabbitMqConfig.ORDER_EXCHANGE);
        } catch (Exception ex) {
            log.warn("Không thể đẩy event [{}] lên RabbitMQ (broker có thể chưa bật): {}",
                    event.getEventId(), ex.getMessage());
        }
    }
}
