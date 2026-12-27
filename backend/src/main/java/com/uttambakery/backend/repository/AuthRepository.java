package com.uttambakery.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.uttambakery.backend.entity.Auth;

@Repository
public interface AuthRepository extends JpaRepository<Auth, Long> {

    Optional<Auth> findByNameAndNumber(String name, String number);

    @Query("SELECT a FROM Auth a WHERE LOWER(TRIM(a.name)) = LOWER(TRIM(:name)) AND TRIM(a.number) = TRIM(:number)")
    Optional<Auth> findMatchingUser(
            @Param("name") String name,
            @Param("number") String number
    );
    Optional<Auth> findByNumber(String number);
}
