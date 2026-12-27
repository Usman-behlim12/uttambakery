package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.ProductEntity;
import com.uttambakery.backend.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    // CREATE
    public ProductEntity create(ProductEntity product) {
        product.setId(null);
        return productRepository.save(product);
    }

    // SHOW ALL
    public List<ProductEntity> showAll() {
        return productRepository.findAll();
    }

    // SHOW BY ID
    public ProductEntity showById(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Product not found"
                        ));
    }

    // UPDATE
    public ProductEntity update(Long id, ProductEntity data) {

        ProductEntity product = showById(id);

        product.setName(data.getName());
        product.setBakery(data.getBakery());
        product.setWeightofbox(data.getWeightofbox());

        return productRepository.save(product);
    }

    // DELETE
    public String delete(Long id) {

        ProductEntity product = showById(id);

        productRepository.delete(product);

        return "Product deleted successfully";
    }
}