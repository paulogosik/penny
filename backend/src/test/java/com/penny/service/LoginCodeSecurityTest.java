package com.penny.service;

import com.penny.web.SessionCookies;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class LoginCodeSecurityTest {

    private final UUID userId = UUID.randomUUID();

    @Test
    void generatedCodesAlwaysHaveSixDigitsAndDoNotRepeatOften() {
        LoginCodeGenerator generator = new LoginCodeGenerator();
        Set<String> codes = new HashSet<>();
        for (int i = 0; i < 10_000; i++) {
            String code = generator.generate();
            assertThat(code).matches("[0-9]{6}");
            codes.add(code);
        }

        assertThat(codes).hasSizeGreaterThan(9_800);
        for (char first = '0'; first <= '9'; first++) {
            String prefix = String.valueOf(first);
            assertThat(codes.stream().filter(code -> code.startsWith(prefix)).count()).isGreaterThan(700);
        }
    }

    @Test
    void hashMatchesOnlyTheSameCodeOfTheSameUserWithTheSameSecret() {
        LoginCodeHasher hasher = new LoginCodeHasher("segredo-a");
        String hash = hasher.hash(userId, "482913");

        assertThat(hasher.matches(userId, "482913", hash)).isTrue();
        assertThat(new LoginCodeHasher("segredo-a").matches(userId, "482913", hash)).isTrue();
        assertThat(hasher.matches(userId, "482914", hash)).isFalse();
        assertThat(hasher.matches(UUID.randomUUID(), "482913", hash)).isFalse();
        assertThat(new LoginCodeHasher("segredo-b").matches(userId, "482913", hash)).isFalse();
    }

    @Test
    void hashIsNotAPlainDigestOfTheCode() throws Exception {
        String hash = new LoginCodeHasher("segredo-a").hash(userId, "482913");

        for (String input : List.of("482913", userId + "482913", userId + ":482913")) {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            assertThat(hash).isNotEqualToIgnoringCase(HexFormat.of().formatHex(digest));
            assertThat(hash).isNotEqualTo(Base64.getEncoder().encodeToString(digest));
        }
        assertThat(hash).doesNotContain("482913", "segredo-a");
    }

    @Test
    void hasherWorksWithoutAConfiguredToken() {
        LoginCodeHasher hasher = new LoginCodeHasher("");

        assertThat(hasher.matches(userId, "482913", hasher.hash(userId, "482913"))).isTrue();
    }

    @Test
    void secureAttributeCanOnlyBeTurnedOffByConfiguration() {
        assertThat(new SessionCookies(true).create("token", Duration.ofDays(30)).isSecure()).isTrue();
        assertThat(new SessionCookies(true).expired().isSecure()).isTrue();

        SessionCookies insecure = new SessionCookies(false);
        assertThat(insecure.create("token", Duration.ofDays(30)).isSecure()).isFalse();
        assertThat(insecure.create("token", Duration.ofDays(30)).isHttpOnly()).isTrue();
        assertThat(insecure.create("token", Duration.ofDays(30)).getSameSite()).isEqualTo("Strict");
    }
}
