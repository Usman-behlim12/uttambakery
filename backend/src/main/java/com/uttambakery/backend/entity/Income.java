
package com.uttambakery.backend.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "income",
        uniqueConstraints = @UniqueConstraint(columnNames = "delivery_id")
)
@Data
@NoArgsConstructor
public class Income {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // One income record belongs to one delivery
    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "delivery_id", nullable = false)
    private Delivery delivery;

    // Snapshot of financial details
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal sellingRatePerBox;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal costPricePerBox;

    @Column(nullable = false)
    private Integer boxes;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal totalRevenue;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal totalCost;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal profit;

    @Column(updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
