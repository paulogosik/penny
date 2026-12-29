package com.penny.controller;

import com.penny.dto.LoginCodeRequest;
import com.penny.dto.LoginCodeResponse;
import com.penny.dto.LoginVerificationRequest;
import com.penny.dto.UserResponse;
import com.penny.service.LoginService;
import com.penny.service.PanelSessionService;
import com.penny.web.SessionCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final LoginService loginService;
    private final PanelSessionService panelSessions;
    private final SessionCookies sessionCookies;

    public AuthController(LoginService loginService, PanelSessionService panelSessions, SessionCookies sessionCookies) {
        this.loginService = loginService;
        this.panelSessions = panelSessions;
        this.sessionCookies = sessionCookies;
    }

    @PostMapping("/code")
    public LoginCodeResponse requestCode(@Valid @RequestBody LoginCodeRequest request) {
        return loginService.requestCode(request.phoneNumber());
    }

    @PostMapping("/verify")
    public ResponseEntity<UserResponse> verify(@Valid @RequestBody LoginVerificationRequest request) {
        LoginService.Login login = loginService.verify(request.phoneNumber(), request.code());
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, sessionCookies.create(login.sessionToken(), PanelSessionService.DURATION).toString())
            .body(login.user());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        SessionCookies.read(request).ifPresent(panelSessions::end);
        return ResponseEntity.noContent()
            .header(HttpHeaders.SET_COOKIE, sessionCookies.expired().toString())
            .build();
    }
}
