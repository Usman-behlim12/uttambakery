package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.ChemburDelivery;
import com.uttambakery.backend.repository.ChemburDeliveryRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ChemburDeliveryService {

    private final ChemburDeliveryRepository chemburDeliveryRepository;

    public ChemburDeliveryService(ChemburDeliveryRepository chemburDeliveryRepository) {
        this.chemburDeliveryRepository = chemburDeliveryRepository;
    }

    // CREATE
    public ChemburDelivery create(ChemburDelivery chemburDelivery) {
        return chemburDeliveryRepository.save(chemburDelivery);
    }

    // SHOW ALL
    public List<ChemburDelivery> showAll() {
        return chemburDeliveryRepository.findAllByOrderByIdDesc();
    }

    // SHOW BY ID
    public ChemburDelivery showById(Long id) {
        return chemburDeliveryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chembur delivery entry not found with ID: " + id));
    }

    // UPDATE
    public ChemburDelivery update(Long id, ChemburDelivery data) {
        ChemburDelivery existing = showById(id);

        if (data.getBoxstock() != null) {
            existing.setBoxstock(data.getBoxstock());
        }

        if (data.getType() != null) {
            existing.setType(data.getType());
        }

        if (data.getRate() != null) {
            existing.setRate(data.getRate());
        }

        return chemburDeliveryRepository.save(existing);
    }

    // DELETE
    public String delete(Long id) {
        ChemburDelivery existing = showById(id);
        chemburDeliveryRepository.delete(existing);
        return "Chembur delivery entry deleted successfully";
    }
}