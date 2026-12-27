package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.Delivery;
import com.uttambakery.backend.service.DeliveryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/delivery")
@CrossOrigin(origins = "*")
public class DeliveryController {

    private final DeliveryService deliveryService;

    public DeliveryController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(@RequestBody Delivery delivery) {

        Delivery result = deliveryService.createDelivery(delivery);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Delivery created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<Delivery> deliveries = deliveryService.getAllDeliveries();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Deliveries fetched successfully",
                        "data", deliveries
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        Delivery delivery = deliveryService.getDeliveryById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Delivery fetched successfully",
                        "data", delivery
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @RequestBody Delivery data) {

        Delivery result = deliveryService.updateDelivery(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Delivery updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        deliveryService.deleteDelivery(id);

        return ResponseEntity.ok(
                Map.of("message", "Delivery deleted successfully")
        );
    }
}