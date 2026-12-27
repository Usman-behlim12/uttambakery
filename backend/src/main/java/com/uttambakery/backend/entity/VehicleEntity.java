
package com.uttambakery.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "vehicles")
public class VehicleEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Driver name is compulsory
    @NotBlank(message = "Driver name is required")
    @Column(nullable = false)
    private String driverName;

    // Vehicle owner name is optional
    private String vehicleOwnerName;

    // Automatically generated date and time
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // Product Foreign Key
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false)
    private ProductEntity product;


    private String boxs;
    private String type;

    // Stock quantity
    @NotNull(message = "Stock is required")
    @Positive(message = "Stock must be greater than zero")
    @Column(nullable = false)
    private Integer stock;

    // Product rate
    @NotNull(message = "Rate is required")
    @Positive(message = "Rate must be greater than zero")
    @Column(nullable = false)
    private BigDecimal rate;

}
