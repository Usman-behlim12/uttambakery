package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.Chembur;
import com.uttambakery.backend.repository.ChemburRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ChemburService {

    private final ChemburRepository chemburRepository;

    public ChemburService(ChemburRepository chemburRepository) {
        this.chemburRepository = chemburRepository;
    }

    // CREATE
    public Chembur create(Chembur chembur) {
        return chemburRepository.save(chembur);
    }

    // SHOW ALL
    public List<Chembur> showAll() {
        return chemburRepository.findAllByOrderByIdDesc();
    }

    // SHOW BY ID
    public Chembur showById(Long id) {
        return chemburRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chembur entry not found with ID: " + id));
    }

    // UPDATE
    public Chembur update(Long id, Chembur data) {
        Chembur existing = showById(id);

        if (data.getBox() != null) {
            existing.setBox(data.getBox());
        }

        if (data.getType() != null) {
            existing.setType(data.getType());
        }

        return chemburRepository.save(existing);
    }

    // DELETE
    public String delete(Long id) {
        Chembur existing = showById(id);
        chemburRepository.delete(existing);
        return "Chembur entry deleted successfully";
    }
}