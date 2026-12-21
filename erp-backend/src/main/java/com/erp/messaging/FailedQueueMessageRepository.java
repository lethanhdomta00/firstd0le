package com.erp.messaging;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FailedQueueMessageRepository extends JpaRepository<FailedQueueMessage, Long> {
    Page<FailedQueueMessage> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<FailedQueueMessage> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
}
