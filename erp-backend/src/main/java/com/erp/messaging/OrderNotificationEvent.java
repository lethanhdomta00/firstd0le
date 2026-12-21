package com.erp.messaging;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * Sự kiện đơn hàng đẩy qua RabbitMQ để xử lý thông báo bất đồng bộ.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderNotificationEvent {

    private String eventId;
    private String eventType; // CREATED, STATUS_CHANGED, TEST
    private Long orderId;
    private String orderCode;
    private String customerName;
    private String customerPhone;
    private BigDecimal totalAmount;
    private String status;
    private String triggeredBy;
    private String occurredAt;

    /**
     * Cờ dùng để giả lập lỗi khi học/demo cơ chế Retry + Dead Letter Queue.
     */
    @Builder.Default
    private boolean simulateFailure = false;
}
