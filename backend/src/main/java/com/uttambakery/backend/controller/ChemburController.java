package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.Chembur;
import com.uttambakery.backend.service.ChemburService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/chembur")
@CrossOrigin(origins = "*")
public class ChemburController {

    private final ChemburService chemburService;

    public ChemburController(ChemburService chemburService) {
        this.chemburService = chemburService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(@Valid @RequestBody Chembur chembur) {

        Chembur result = chemburService.create(chembur);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Chembur entry created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<Chembur> list = chemburService.showAll();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur entries fetched successfully",
                        "data", list
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        Chembur chembur = chemburService.showById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur entry fetched successfully",
                        "data", chembur
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody Chembur data) {

        Chembur result = chemburService.update(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Chembur entry updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        String result = chemburService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", result)
        );
    }
}