package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.BakeryEntity;
import com.uttambakery.backend.exception.ResourceNotFoundException;
import com.uttambakery.backend.repository.BakeryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class BakeryService {

    private final BakeryRepository bakeryRepository;

    public BakeryService(BakeryRepository bakeryRepository) {
        this.bakeryRepository = bakeryRepository;
    }

    // CREATE
    public BakeryEntity create(BakeryEntity bakery) {
        bakery.setId(null);
        return bakeryRepository.save(bakery);
    }

    // SHOW ALL
    public List<BakeryEntity> showAll() {
        return bakeryRepository.findAll();
    }

    // SHOW BY ID
    public BakeryEntity showById(Long id) {
        return bakeryRepository.findById(id)
                .orElseThrow(() ->

                        new ResourceNotFoundException("bakery not found")
                        );
    }

    // UPDATE
    public BakeryEntity update(Long id, BakeryEntity data) {

        BakeryEntity bakery = showById(id);

        bakery.setBakeryName(data.getBakeryName());
        bakery.setOwnerName(data.getOwnerName());
        bakery.setNumber(data.getNumber());

        return bakeryRepository.save(bakery);
    }

    // DELETE
    public String delete(Long id) {

        BakeryEntity bakery = showById(id);

        bakeryRepository.delete(bakery);

        return "Bakery deleted successfully";
    }
}