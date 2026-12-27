package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.ChemburDelivery;
import com.uttambakery.backend.service.ChemburDeliveryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/chembur-delivery")
@CrossOrigin(origins = "*")
public class ChemburDeliveryController {

    private final ChemburDeliveryService chemburDeliveryService;

    public ChemburDeliveryController(ChemburDeliveryService chemburDeliveryService) {
        this.chemburDeliveryService = chemburDeliveryService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(@Valid @RequestBody ChemburDelivery chemburDelivery) {

        ChemburDelivery result = chemburDeliveryService.create(chemburDelivery);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Chembur delivery entry created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<ChemburDelivery> list = chemburDeliveryService.showAll();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur delivery entries fetched successfully",
                        "data", list
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        ChemburDelivery chemburDelivery = chemburDeliveryService.showById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur delivery entry fetched successfully",
                        "data", chemburDelivery
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody ChemburDelivery data) {

        ChemburDelivery result = chemburDeliveryService.update(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur delivery entry updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        String result = chemburDeliveryService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", result)
        );
    }
}