
package com.uttambakery.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.uttambakery.backend.dto.CreateIncomeRequest;
import com.uttambakery.backend.entity.Income;
import com.uttambakery.backend.service.IncomeService;

@RestController
@RequestMapping("/api/income")
@CrossOrigin(origins = "*")
public class IncomeController {

    private final IncomeService incomeService;

    public IncomeController(IncomeService incomeService) {
        this.incomeService = incomeService;
    }

    // CREATE INCOME
    @PostMapping("/create")
    public ResponseEntity<?> create(
            @RequestBody CreateIncomeRequest request) {

        Income result = incomeService.createIncome(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Income created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL INCOME
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<Income> result = incomeService.getAllIncome();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Income fetched successfully",
                        "data", result
                )
        );
    }

    // SHOW INCOME BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        Income result = incomeService.getIncomeById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Income fetched successfully",
                        "data", result
                )
        );
    }

    // DELETE INCOME
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        incomeService.deleteIncome(id);

        return ResponseEntity.ok(
                Map.of("message", "Income deleted successfully")
        );
    }
}
