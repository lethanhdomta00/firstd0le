package com.erp.messaging;

import com.erp.order.dto.OrderDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Producer đẩy sự kiện đơn hàng lên RabbitMQ Exchange.
 * An toàn: nếu RabbitMQ chưa khởi động ở local, chỉ ghi log cảnh báo để không làm gián đoạn API tạo đơn.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class OrderEventProducer {

    private final RabbitTemplate rabbitTemplate;

    @Value("${erp.rabbitmq.enabled:true}")
    private boolean rabbitMqEnabled;

    public void publishOrderEvent(String eventType, OrderDto order, String triggeredBy) {
        if (order == null) {
            return;
        }
        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId(UUID.randomUUID().toString())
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

        sendEvent(routingKey, event);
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
