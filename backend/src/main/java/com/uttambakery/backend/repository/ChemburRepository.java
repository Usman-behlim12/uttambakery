package com.uttambakery.backend.repository;

import com.uttambakery.backend.entity.Chembur;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChemburRepository extends JpaRepository<Chembur, Long> {
    List<Chembur> findAllByOrderByIdDesc();
}