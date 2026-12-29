package com.penny.service;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class LoginCodeGenerator {

    private final SecureRandom random = new SecureRandom();

    public String generate() {
        return "%06d".formatted(random.nextInt(1_000_000));
    }
}
