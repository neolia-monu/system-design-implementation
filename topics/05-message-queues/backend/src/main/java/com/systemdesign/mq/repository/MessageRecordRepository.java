package com.systemdesign.mq.repository;

import com.systemdesign.mq.model.MessageRecordEntity;
import com.systemdesign.mq.model.MessageStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MessageRecordRepository extends JpaRepository<MessageRecordEntity, UUID> {

    List<MessageRecordEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<MessageRecordEntity> findByStatusOrderByCreatedAtDesc(MessageStatus status, Pageable pageable);

    long countByStatus(MessageStatus status);
}
