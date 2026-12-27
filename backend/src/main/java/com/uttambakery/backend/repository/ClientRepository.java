package com.uttambakery.backend.repository;


import com.uttambakery.backend.entity.Clients;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ClientRepository  extends JpaRepository<Clients,Long> {


    Optional<Clients> findByName(String name);
}
