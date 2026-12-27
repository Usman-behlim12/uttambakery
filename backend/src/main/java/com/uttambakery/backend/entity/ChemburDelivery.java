package com.uttambakery.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "chembur_delivery")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChemburDelivery {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull(message = "Box stock is required")
    @Column(name = "boxstock", nullable = false)
    private Integer boxstock;

    @NotBlank(message = "Type is required")
    @Column(name = "type", nullable = false)
    private String type;

    @NotNull(message = "Rate is required")
    @Column(name = "rate", nullable = false)
    private Double rate;

    @Column(name = "date", updatable = false)
    private LocalDate date;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        this.date = LocalDate.now();
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}