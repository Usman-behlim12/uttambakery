
package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.VehicleEntity;
import com.uttambakery.backend.entity.ProductEntity;
import com.uttambakery.backend.repository.VehicleRepository;
import com.uttambakery.backend.repository.ProductRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final ProductRepository productRepository;

    public VehicleService(
            VehicleRepository vehicleRepository,
            ProductRepository productRepository) {

        this.vehicleRepository = vehicleRepository;
        this.productRepository = productRepository;
    }

    // CREATE
    public VehicleEntity create(VehicleEntity vehicle) {

        if (vehicle.getProduct() == null ||
                vehicle.getProduct().getId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Product ID is required"
            );
        }

        Long productId = vehicle.getProduct().getId();

        ProductEntity product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Product not found"
                        ));

        vehicle.setId(null);
        vehicle.setCreatedAt(null);
        vehicle.setProduct(product);

        return vehicleRepository.save(vehicle);
    }

    // SHOW ALL
    public List<VehicleEntity> showAll() {
        return vehicleRepository.findAll();
    }

    // SHOW BY ID
    public VehicleEntity showById(Long id) {

        return vehicleRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Vehicle not found"
                        ));
    }

    // UPDATE
    public VehicleEntity update(Long id, VehicleEntity data) {

        VehicleEntity vehicle = showById(id);

        if (data.getProduct() == null ||
                data.getProduct().getId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Product ID is required"
            );
        }

        ProductEntity product = productRepository
                .findById(data.getProduct().getId())
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Product not found"
                        ));

        vehicle.setDriverName(data.getDriverName());
        vehicle.setVehicleOwnerName(data.getVehicleOwnerName());
vehicle.setBoxs(data.getBoxs());
vehicle.setType(data.getType());
        vehicle.setStock(data.getStock());
        vehicle.setRate(data.getRate());
        vehicle.setProduct(product);

        return vehicleRepository.save(vehicle);
    }

    // DELETE
    public String delete(Long id) {

        VehicleEntity vehicle = showById(id);

        vehicleRepository.delete(vehicle);

        return "Vehicle deleted successfully";
    }
}
