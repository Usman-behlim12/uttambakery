package com.uttambakery.backend.dto;


import lombok.Data;

@Data
public class AuthResponseDto {


    String message;

    String token;

    String name;

    String number;
}
