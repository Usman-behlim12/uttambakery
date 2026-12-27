package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.Clients;
import com.uttambakery.backend.entity.Delivery;
import com.uttambakery.backend.entity.ProductEntity;
import com.uttambakery.backend.repository.ClientRepository;
import com.uttambakery.backend.repository.DeliveryRepository;
import com.uttambakery.backend.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class DeliveryService {

    @Autowired
    private DeliveryRepository deliveryRepository;

    @Autowired
    private ClientRepository clientRepository;

    @Autowired
    private ProductRepository productRepository;

    // CREATE DELIVERY
    public Delivery createDelivery(Delivery delivery) {
        if (delivery.getClient() == null || delivery.getClient().getId() == null) {
            throw new RuntimeException("Client is required");
        }
        if (delivery.getProduct() == null || delivery.getProduct().getId() == null) {
            throw new RuntimeException("Product is required");
        }

        Clients client = clientRepository.findById(delivery.getClient().getId())
                .orElseThrow(() -> new RuntimeException("Client not found"));

        ProductEntity product = productRepository.findById(delivery.getProduct().getId())
                .orElseThrow(() -> new RuntimeException("Product not found"));

        delivery.setClient(client);
        delivery.setProduct(product);

        return deliveryRepository.save(delivery);
    }

    // SHOW ALL DELIVERIES (LATEST FIRST)
    public List<Delivery> getAllDeliveries() {
        return deliveryRepository.findAllByOrderByIdDesc();
    }

    // GET SINGLE DELIVERY BY ID
    public Delivery getDeliveryById(Long id) {
        return deliveryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Delivery not found with ID: " + id));
    }

    // UPDATE DELIVERY
    public Delivery updateDelivery(Long id, Delivery updatedData) {
        Delivery existing = getDeliveryById(id);

        if (updatedData.getClient() != null && updatedData.getClient().getId() != null) {
            Clients client = clientRepository.findById(updatedData.getClient().getId())
                    .orElseThrow(() -> new RuntimeException("Client not found"));
            existing.setClient(client);
        }

        if (updatedData.getProduct() != null && updatedData.getProduct().getId() != null) {
            ProductEntity product = productRepository.findById(updatedData.getProduct().getId())
                    .orElseThrow(() -> new RuntimeException("Product not found"));
            existing.setProduct(product);
        }

        if (updatedData.getDeliveredBy() != null) {
            existing.setDeliveredBy(updatedData.getDeliveredBy());
        }

        if (updatedData.getRate() != null) {
            existing.setRate(updatedData.getRate());
        }

        if (updatedData.getBoxes() != null) {
            existing.setBoxes(updatedData.getBoxes());
        }

        return deliveryRepository.save(existing);
    }

    // DELETE DELIVERY
    public void deleteDelivery(Long id) {
        Delivery existing = getDeliveryById(id);
        deliveryRepository.delete(existing);
    }
}