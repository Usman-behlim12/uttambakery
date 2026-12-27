package com.uttambakery.backend.controller;

import com.uttambakery.backend.entity.Clients;
import com.uttambakery.backend.service.ClientService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/clients")
@CrossOrigin("*")
public class ClientController {

    private final ClientService clientsService;

    public ClientController(ClientService clientsService) {
        this.clientsService = clientsService;
    }

    // Create Client
    @PostMapping("/create")
    public ResponseEntity<Clients> createClient(
            @Valid @RequestBody Clients clients) {

        Clients savedClient = clientsService.createClient(clients);

        return new ResponseEntity<>(savedClient, HttpStatus.CREATED);
    }

    // Show All Clients
    @GetMapping("/showAll")
    public ResponseEntity<List<Clients>> getAllClients() {

        return ResponseEntity.ok(clientsService.getAllClients());
    }

    // Get Client By ID
    @GetMapping("/{id}")
    public ResponseEntity<Clients> getClientById(@PathVariable Long id) {

        return ResponseEntity.ok(clientsService.getClientById(id));
    }

    // Update Client
    @PutMapping("/update/{id}")
    public ResponseEntity<Clients> updateClient(
            @PathVariable Long id,
            @Valid @RequestBody Clients clients) {

        Clients updatedClient = clientsService.updateClient(id, clients);

        return ResponseEntity.ok(updatedClient);
    }

    // Delete Client
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<String> deleteClient(@PathVariable Long id) {

        return ResponseEntity.ok(clientsService.deleteClient(id));
    }
}