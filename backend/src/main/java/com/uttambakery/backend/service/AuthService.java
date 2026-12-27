package com.uttambakery.backend.service;

import com.uttambakery.backend.dto.AuthRequestDto;
import com.uttambakery.backend.entity.Auth;
import com.uttambakery.backend.exception.ResourceNotFoundException;
import com.uttambakery.backend.repository.AuthRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class AuthService {

    private final AuthRepository authRepository;

    public AuthService(AuthRepository authRepository) {
        this.authRepository = authRepository;
    }

    public Auth login(AuthRequestDto data) {
        // 1. Basic Validation (IllegalArgumentException -> Controller 400 Bad Request bhejega)
        if (data == null || data.getNumber() == null || data.getNumber().trim().isEmpty()) {
           throw new ResourceNotFoundException("user not found ");
        }
        if (data.getName() == null || data.getName().trim().isEmpty()) {
            throw new IllegalArgumentException("Name is required");
        }

        String cleanNumber = data.getNumber().trim();
        String cleanName = data.getName().trim();

        // 2. Check karo ki user pehle se exist karta hai ya nahi
        Optional<Auth> existingUser = authRepository.findByNumber(cleanNumber);

        if (existingUser.isPresent()) {
            Auth auth = existingUser.get();

            // Optional: Agar existing user ka naam match nahi karta toh SecurityException (401 Unauthorized)
            if (!auth.getName().equalsIgnoreCase(cleanName)) {
                throw new SecurityException("Invalid credentials for this mobile number");
            }
            return auth;
        }

        // 3. Normal Login / Auto-Register: Agar naya user hai toh save karke return karo
        Auth newUser = new Auth();
        newUser.setName(cleanName);
        newUser.setNumber(cleanNumber);

        return authRepository.save(newUser);
    }
}