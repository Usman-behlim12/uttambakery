package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.ProductEntity;
import com.uttambakery.backend.service.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/products")
@CrossOrigin(origins = "*")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    // CREATE
    @PostMapping("/create")
    public ResponseEntity<?> create(@RequestBody ProductEntity product) {

        ProductEntity result = productService.create(product);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Product created successfully",
                        "data", result
                )
        );
    }

    // SHOW ALL
    @GetMapping("/showAll")
    public ResponseEntity<?> showAll() {

        List<ProductEntity> products = productService.showAll();

        return ResponseEntity.ok(
                Map.of(
                        "message", "Products fetched successfully",
                        "data", products
                )
        );
    }

    // SHOW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<?> showById(@PathVariable Long id) {

        ProductEntity product = productService.showById(id);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Product fetched successfully",
                        "data", product
                )
        );
    }

    // UPDATE
    @PutMapping("/update/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @RequestBody ProductEntity data) {

        ProductEntity result = productService.update(id, data);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Product updated successfully",
                        "data", result
                )
        );
    }

    // DELETE
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        String result = productService.delete(id);

        return ResponseEntity.ok(
                Map.of("message", result)
        );
    }
}