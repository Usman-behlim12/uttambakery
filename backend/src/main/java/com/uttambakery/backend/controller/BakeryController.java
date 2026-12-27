package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.BakeryEntity;
import com.uttambakery.backend.service.BakeryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bakery")
@CrossOrigin(origins = "*")
public class BakeryController {

    private final BakeryService bakeryService;

    public BakeryController(BakeryService bakeryService) {
        this.bakeryService = bakeryService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(@RequestBody BakeryEntity bakery) {

        BakeryEntity result = bakeryService.create(bakery);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Bakery created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<BakeryEntity> result = bakeryService.showAll();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Bakery fetched successfully",
                        "data", result
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        BakeryEntity result = bakeryService.showById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Bakery fetched successfully",
                        "data", result
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @RequestBody BakeryEntity data) {

        BakeryEntity result = bakeryService.update(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Bakery updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        String result = bakeryService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", result)
        );
    }
}