package com.systemdesign.mq.repository;

import com.systemdesign.mq.model.FanoutDeliveryEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface FanoutDeliveryRepository extends JpaRepository<FanoutDeliveryEntity, UUID> {

    List<FanoutDeliveryEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
