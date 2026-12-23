package com.erp.messaging;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Lưu vết eventId đã xử lý thành công để đảm bảo tính Idempotency (chống xử lý trùng lặp).
 */
@Entity
@Table(
    name = "processed_events",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_processed_event_id", columnNames = "event_id")
    },
    indexes = {
        @Index(name = "idx_pe_processed_at", columnList = "processed_at")
    }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProcessedEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, length = 64)
    private String eventId;

    @Column(name = "event_type", length = 50)
    private String eventType;

    @Column(name = "order_code", length = 64)
    private String orderCode;

    @Column(name = "processed_at", nullable = false)
    private LocalDateTime processedAt;
}
