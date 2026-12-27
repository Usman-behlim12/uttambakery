
package com.uttambakery.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "login")
public class Auth {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @NotNull(message = "name is required")
    @Column(name = "name")
    private String name;


    @NotNull(message = "number is required")
    @Column(name = "number")
    private String number;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
