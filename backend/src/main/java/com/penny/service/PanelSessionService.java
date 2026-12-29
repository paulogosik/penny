package com.penny.service;

import com.penny.model.PanelSession;
import com.penny.model.User;
import com.penny.repository.PanelSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
public class PanelSessionService {

    public static final Duration DURATION = Duration.ofDays(30);

    private static final int TOKEN_BYTES = 32;

    private final PanelSessionRepository sessions;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public PanelSessionService(PanelSessionRepository sessions, Clock clock) {
        this.sessions = sessions;
        this.clock = clock;
    }

    @Transactional
    public String create(User user) {
        Instant now = clock.instant();
        sessions.deleteByUserAndExpiresAtLessThanEqual(user, now);
        String token = newToken();
        sessions.save(new PanelSession(user, hash(token), now, now.plus(DURATION)));
        return token;
    }

    @Transactional(readOnly = true)
    public Optional<User> findUser(String token) {
        return sessions.findUserByActiveToken(hash(token), clock.instant());
    }

    @Transactional
    public void end(String token) {
        sessions.deleteByTokenHash(hash(token));
    }

    private String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo indisponível: SHA-256", e);
        }
    }
}
