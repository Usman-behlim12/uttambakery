
package com.uttambakery.backend.repository;

import com.uttambakery.backend.entity.VehicleEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VehicleRepository extends JpaRepository<VehicleEntity, Long> {

    @Override
    @EntityGraph(attributePaths = {"product", "product.bakery"})
    List<VehicleEntity> findAll();

    @Override
    @EntityGraph(attributePaths = {"product", "product.bakery"})
    Optional<VehicleEntity> findById(Long id);

}
