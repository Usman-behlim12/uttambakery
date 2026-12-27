
package com.uttambakery.backend.service;

import com.uttambakery.backend.entity.Clients;
import com.uttambakery.backend.entity.ProductEntity;
import com.uttambakery.backend.repository.ClientRepository;
import com.uttambakery.backend.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ClientService {

    private final ClientRepository clientsRepository;
    private final ProductRepository productRepository;

    public ClientService(ClientRepository clientsRepository,
                         ProductRepository productRepository) {
        this.clientsRepository = clientsRepository;
        this.productRepository = productRepository;
    }

    // Create Client
    public Clients createClient(Clients clients) {

        Long productId = clients.getProduct().getId();

        ProductEntity product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new RuntimeException("Product not found with id: " + productId));

        clients.setProduct(product);

        return clientsRepository.save(clients);
    }

    // Show All Clients
    public List<Clients> getAllClients() {
        return clientsRepository.findAll();
    }

    // Get Client By ID
    public Clients getClientById(Long id) {

        return clientsRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Client not found with id: " + id));
    }

    // Update Client
    public Clients updateClient(Long id, Clients clients) {

        Clients existingClient = clientsRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Client not found with id: " + id));

        Long productId = clients.getProduct().getId();

        ProductEntity product = productRepository.findById(productId)
                .orElseThrow(() ->
                        new RuntimeException("Product not found with id: " + productId));

        existingClient.setName(clients.getName());
        existingClient.setNumber(clients.getNumber());
        existingClient.setAddress(clients.getAddress());
        existingClient.setRate(clients.getRate());

        // Update Product Foreign Key
        existingClient.setProduct(product);

        return clientsRepository.save(existingClient);
    }

    // Delete Client
    public String deleteClient(Long id) {

        Clients existingClient = clientsRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Client not found with id: " + id));

        clientsRepository.delete(existingClient);

        return "Client deleted successfully";
    }
}
