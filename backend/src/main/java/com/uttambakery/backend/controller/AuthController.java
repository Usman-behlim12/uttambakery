package com.uttambakery.backend.controller;

import com.uttambakery.backend.dto.AuthRequestDto;
import com.uttambakery.backend.dto.AuthResponseDto;
import com.uttambakery.backend.entity.Auth;
import com.uttambakery.backend.security.JwtService;
import com.uttambakery.backend.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin("*")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    public AuthController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthRequestDto data) {
        try {
            Auth auth = authService.login(data);
            String token = jwtService.generateToken(auth.getName());

            AuthResponseDto response = new AuthResponseDto();
            response.setMessage("Login Successfully");
            response.setToken(token);
            response.setName(auth.getName());
            response.setNumber(auth.getNumber());

            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", ex.getMessage()));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", ex.getMessage()));
        }
    }
}