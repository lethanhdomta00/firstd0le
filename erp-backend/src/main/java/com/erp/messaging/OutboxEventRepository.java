package com.erp.messaging;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, Long> {

    @Query("SELECT o FROM OutboxEvent o WHERE o.status = 'PENDING' OR (o.status = 'FAILED' AND o.retryCount < :maxRetries) ORDER BY o.createdAt ASC")
    List<OutboxEvent> findRelayCandidates(@Param("maxRetries") int maxRetries, Pageable pageable);

    @Query("SELECT o FROM OutboxEvent o WHERE o.status IN ('PENDING', 'FAILED') ORDER BY o.createdAt ASC")
    List<OutboxEvent> findAllUnpublishedForManualRelay(Pageable pageable);

    Page<OutboxEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<OutboxEvent> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
}
