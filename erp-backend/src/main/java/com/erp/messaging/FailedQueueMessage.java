package com.erp.messaging;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Lưu trữ các message thất bại sau khi vượt quá số lần retry và rớt vào Dead Letter Queue.
 */
@Entity
@Table(
    name = "failed_queue_messages",
    indexes = {
        @Index(name = "idx_fqm_status_created", columnList = "status, created_at"),
        @Index(name = "idx_fqm_event_id", columnList = "event_id")
    }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FailedQueueMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, length = 64)
    private String eventId;

    @Column(name = "queue_name", nullable = false, length = 120)
    private String queueName;

    @Column(name = "routing_key", nullable = false, length = 120)
    private String routingKey;

    @Lob
    @Column(name = "payload_json", nullable = false, columnDefinition = "TEXT")
    private String payloadJson;

    @Column(name = "error_message", length = 1000)
    private String errorMessage;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "status", nullable = false, length = 30)
    private String status; // PENDING_REPLAY, REPLAYED

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "replayed_at")
    private LocalDateTime replayedAt;
}
