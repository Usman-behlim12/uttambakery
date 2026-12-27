package com.uttambakery.backend.repository;

import com.uttambakery.backend.entity.ChemburDelivery;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChemburDeliveryRepository extends JpaRepository<ChemburDelivery, Long> {
    List<ChemburDelivery> findAllByOrderByIdDesc();
}