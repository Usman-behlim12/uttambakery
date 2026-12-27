
package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.VehicleEntity;
import com.uttambakery.backend.service.VehicleService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/vehicle")
@CrossOrigin(origins = "*")
public class VehicleController {

    private final VehicleService vehicleService;

    public VehicleController(VehicleService vehicleService) {
        this.vehicleService = vehicleService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(
            @Valid @RequestBody VehicleEntity vehicle) {

        VehicleEntity result = vehicleService.create(vehicle);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Vehicle entry created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<VehicleEntity> result = vehicleService.showAll();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Vehicle records fetched successfully",
                        "data", result
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        VehicleEntity result = vehicleService.showById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Vehicle fetched successfully",
                        "data", result
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody VehicleEntity data) {

        VehicleEntity result = vehicleService.update(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Vehicle updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        String result = vehicleService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", result)
        );
    }
}
