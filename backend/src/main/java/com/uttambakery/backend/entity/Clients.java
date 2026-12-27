package com.uttambakery.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@AllArgsConstructor
@NoArgsConstructor
public class Clients {

@Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

@Column(name = "name")
@NotNull(message = "name is required")
private String name;


    @Column(name = "number")
    @NotNull(message = "number is required")
private String number;


    @Column(name = "address")
    @NotNull(message = "address is required")
private String address;



    @ManyToOne
    @JoinColumn(name = "product_id")
    private ProductEntity product;

    @Column(name = "rate")
    @NotNull(message = "rate is required")
    private String rate;



}
