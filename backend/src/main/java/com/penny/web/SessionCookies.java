package com.penny.web;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.util.WebUtils;

import java.time.Duration;
import java.util.Optional;

@Component
public class SessionCookies {

    public static final String NAME = "penny_session";

    private static final String PATH = "/api";

    private final boolean secure;

    public SessionCookies(@Value("${panel.cookie.secure}") boolean secure) {
        this.secure = secure;
    }

    public ResponseCookie create(String token, Duration duration) {
        return ResponseCookie.from(NAME, token)
            .path(PATH)
            .maxAge(duration)
            .httpOnly(true)
            .secure(secure)
            .sameSite("Strict")
            .build();
    }

    public ResponseCookie expired() {
        return create("", Duration.ZERO);
    }

    public static Optional<String> read(HttpServletRequest request) {
        return Optional.ofNullable(WebUtils.getCookie(request, NAME)).map(Cookie::getValue);
    }
}
