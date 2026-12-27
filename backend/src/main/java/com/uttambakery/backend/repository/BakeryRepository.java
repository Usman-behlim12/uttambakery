package com.uttambakery.backend.repository;

import com.uttambakery.backend.entity.BakeryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BakeryRepository extends JpaRepository<BakeryEntity, Long> {
}