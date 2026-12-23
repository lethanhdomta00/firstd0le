package com.erp.messaging;

import com.erp.service.TelegramService;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Consumer lắng nghe queue thông báo đơn hàng.
 * Hỗ trợ cơ chế Retry qua TTL Queue (tối đa 3 lần) trước khi đẩy vào Dead Letter Queue (DLQ) và lưu DB.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OrderNotificationConsumer {

    public static final int MAX_RETRIES = 3;

    private final TelegramService telegramService;
    private final FailedQueueMessageRepository failedQueueMessageRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final RabbitTemplate rabbitTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @RabbitListener(queues = RabbitMqConfig.ORDER_NOTIFICATION_QUEUE)
    public void handleOrderNotification(OrderNotificationEvent event, Message rawMessage) {
        String eventId = event.getEventId();
        if (eventId != null && !eventId.isBlank() && processedEventRepository.existsByEventId(eventId)) {
            log.info("[IDEMPOTENCY] Bỏ qua event trùng lặp [{}] cho đơn [{}]", eventId, event.getOrderCode());
            return;
        }

        int retryCount = extractRetryCount(rawMessage);
        log.info("Consumer nhận event [{}] đơn [{}], lần thử #{}",
                eventId, event.getOrderCode(), retryCount + 1);

        try {
            if (event.isSimulateFailure()) {
                throw new IllegalStateException("Lỗi giả lập để kiểm thử cơ chế Retry & Dead Letter Queue!");
            }

            if (eventId != null && !eventId.isBlank()) {
                try {
                    processedEventRepository.save(ProcessedEvent.builder()
                            .eventId(eventId)
                            .eventType(event.getEventType())
                            .orderCode(event.getOrderCode())
                            .processedAt(LocalDateTime.now())
                            .build());
                } catch (DataIntegrityViolationException dupEx) {
                    log.info("[IDEMPOTENCY] Phát hiện xử lý đồng thời event [{}] -> bỏ qua bản sao", eventId);
                    return;
                }
            }

            String formattedAmount = event.getTotalAmount() != null
                    ? NumberFormat.getNumberInstance(new Locale("vi", "VN")).format(event.getTotalAmount()) + "đ"
                    : "0đ";

            String text = "<b>[ERP Cloud - RabbitMQ Async]</b>\n"
                    + "📦 Sự kiện: <b>" + safe(event.getEventType()) + "</b>\n"
                    + "🧾 Mã đơn: <code>" + safe(event.getOrderCode()) + "</code>\n"
                    + "👤 Khách hàng: " + safe(event.getCustomerName()) + "\n"
                    + "💰 Tổng tiền: <b>" + formattedAmount + "</b>\n"
                    + "📌 Trạng thái: <code>" + safe(event.getStatus()) + "</code>\n"
                    + "🧑‍💼 Thực hiện: " + safe(event.getTriggeredBy());

            telegramService.sendMessage(text);
            log.info("Xử lý thành công event [{}] cho đơn [{}]", event.getEventId(), event.getOrderCode());
        } catch (Exception ex) {
            if (retryCount >= MAX_RETRIES) {
                log.error("Event [{}] vượt quá {} lần retry -> đẩy vào DLQ & lưu DB. Lý do: {}",
                        event.getEventId(), MAX_RETRIES, ex.getMessage());
                persistAndForwardToDlq(event, ex.getMessage(), retryCount);
                return;
            }
            log.warn("Xử lý event [{}] thất bại lần #{}, đẩy vào Retry Queue (chờ 10s): {}",
                    event.getEventId(), retryCount + 1, ex.getMessage());
            throw new AmqpRejectAndDontRequeueException("Retry needed: " + ex.getMessage(), ex);
        }
    }

    protected void persistAndForwardToDlq(OrderNotificationEvent event, String errorMessage, int retryCount) {
        String payloadJson;
        try {
            payloadJson = objectMapper.writeValueAsString(event);
        } catch (Exception jsonEx) {
            payloadJson = "{\"eventId\":\"" + safe(event.getEventId()) + "\"}";
        }

        FailedQueueMessage failed = FailedQueueMessage.builder()
                .eventId(event.getEventId() != null ? event.getEventId() : "unknown")
                .queueName(RabbitMqConfig.ORDER_NOTIFICATION_QUEUE)
                .routingKey(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY)
                .payloadJson(payloadJson)
                .errorMessage(errorMessage != null && errorMessage.length() > 950
                        ? errorMessage.substring(0, 950) : errorMessage)
                .retryCount(retryCount)
                .status("PENDING_REPLAY")
                .createdAt(LocalDateTime.now())
                .build();
        failedQueueMessageRepository.save(failed);

        try {
            rabbitTemplate.convertAndSend(RabbitMqConfig.ORDER_DLX_EXCHANGE, RabbitMqConfig.ORDER_DLQ_ROUTING_KEY, event);
        } catch (Exception dlqEx) {
            log.warn("Không thể đẩy bản sao vào RabbitMQ DLQ: {}", dlqEx.getMessage());
        }
    }

    protected int extractRetryCount(Message message) {
        if (message == null || message.getMessageProperties() == null) {
            return 0;
        }
        List<Map<String, ?>> xDeath = message.getMessageProperties().getXDeathHeader();
        if (xDeath == null || xDeath.isEmpty()) {
            return 0;
        }
        for (Map<String, ?> entry : xDeath) {
            Object queue = entry.get("queue");
            if (RabbitMqConfig.ORDER_NOTIFICATION_QUEUE.equals(queue)) {
                Object count = entry.get("count");
                if (count instanceof Number number) {
                    return number.intValue();
                }
            }
        }
        return 0;
    }

    private String safe(String val) {
        return val != null ? val : "";
    }
}
