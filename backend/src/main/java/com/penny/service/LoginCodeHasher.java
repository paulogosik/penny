package com.penny.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

@Component
public class LoginCodeHasher {

    private static final String ALGORITHM = "HmacSHA256";

    private final SecretKeySpec key;

    public LoginCodeHasher(@Value("${telegram.bot.token}") String secret) {
        this.key = new SecretKeySpec(("penny-login-code:" + secret).getBytes(StandardCharsets.UTF_8), ALGORITHM);
    }

    public String hash(UUID userId, String code) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal((userId + ":" + code).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Algoritmo indisponível: " + ALGORITHM, e);
        }
    }

    public boolean matches(UUID userId, String code, String hash) {
        return MessageDigest.isEqual(
            hash(userId, code).getBytes(StandardCharsets.UTF_8),
            hash.getBytes(StandardCharsets.UTF_8)
        );
    }
}
