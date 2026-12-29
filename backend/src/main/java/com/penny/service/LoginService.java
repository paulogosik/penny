package com.penny.service;

import com.penny.dto.LoginCodeResponse;
import com.penny.dto.UserResponse;
import com.penny.exception.ApiException;
import com.penny.exception.NotFoundException;
import com.penny.model.LoginCode;
import com.penny.model.User;
import com.penny.repository.LoginCodeRepository;
import com.penny.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class LoginService {

    public record Login(UserResponse user, String sessionToken) {
    }

    private record IssuedCode(UUID id, long telegramUserId, String code, Instant expiresAt) {
    }

    static final Duration CODE_VALIDITY = Duration.ofMinutes(5);

    private static final Duration RESEND_INTERVAL = Duration.ofSeconds(60);
    private static final Duration LIMIT_WINDOW = Duration.ofHours(1);
    private static final int MAX_CODES_PER_WINDOW = 5;
    private static final int MAX_ATTEMPTS = 5;

    private final UserRepository users;
    private final LoginCodeRepository loginCodes;
    private final PanelSessionService sessions;
    private final LoginCodeGenerator generator;
    private final LoginCodeHasher hasher;
    private final LoginCodeSender sender;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public LoginService(
        UserRepository users,
        LoginCodeRepository loginCodes,
        PanelSessionService sessions,
        LoginCodeGenerator generator,
        LoginCodeHasher hasher,
        LoginCodeSender sender,
        PlatformTransactionManager transactionManager,
        Clock clock
    ) {
        this.users = users;
        this.loginCodes = loginCodes;
        this.sessions = sessions;
        this.generator = generator;
        this.hasher = hasher;
        this.sender = sender;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    public LoginCodeResponse requestCode(String rawPhoneNumber) {
        String phoneNumber = PhoneNumbers.normalize(rawPhoneNumber);
        IssuedCode issued = transactionTemplate.execute(status -> issueCode(phoneNumber));
        try {
            sender.send(issued.telegramUserId(), issued.code());
        } catch (RuntimeException e) {
            loginCodes.deleteById(issued.id());
            throw e;
        }
        return new LoginCodeResponse(issued.expiresAt());
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Login verify(String rawPhoneNumber, String code) {
        String phoneNumber = PhoneNumbers.normalize(rawPhoneNumber);
        User user = users.findByPhoneNumberForUpdate(phoneNumber).orElseThrow(LoginService::invalidCode);
        LoginCode loginCode = loginCodes.findFirstByUserOrderByCreatedAtDesc(user).orElseThrow(LoginService::invalidCode);
        Instant now = clock.instant();
        if (!loginCode.isUsable(now)) {
            throw invalidCode();
        }
        if (loginCode.getAttempts() >= MAX_ATTEMPTS) {
            throw new ApiException(
                HttpStatus.TOO_MANY_REQUESTS,
                "TOO_MANY_LOGIN_ATTEMPTS",
                "Muitas tentativas com esse código. Peça um código novo."
            );
        }
        loginCode.registerAttempt();
        if (!hasher.matches(user.getId(), code, loginCode.getCodeHash())) {
            throw invalidCode();
        }
        loginCode.markUsed(now);
        return new Login(UserResponse.from(user), sessions.create(user));
    }

    private IssuedCode issueCode(String phoneNumber) {
        User user = users.findByPhoneNumberForUpdate(phoneNumber)
            .orElseThrow(() -> new NotFoundException(
                "PHONE_NUMBER_NOT_REGISTERED",
                "Não encontrei uma conta com esse número. Abra o bot no Telegram, toque em Iniciar e compartilhe seu número."
            ));
        Instant now = clock.instant();
        loginCodes.deleteByUserAndCreatedAtLessThanEqual(user, now.minus(LIMIT_WINDOW));
        ensureWithinLimits(loginCodes.findByUserOrderByCreatedAtDesc(user), now);

        String code = generator.generate();
        LoginCode saved = loginCodes.save(new LoginCode(user, hasher.hash(user.getId(), code), now, now.plus(CODE_VALIDITY)));
        return new IssuedCode(saved.getId(), user.getTelegramUserId(), code, saved.getExpiresAt());
    }

    private static void ensureWithinLimits(List<LoginCode> recentCodes, Instant now) {
        if (recentCodes.size() >= MAX_CODES_PER_WINDOW) {
            throw rateLimited("Você pediu muitos códigos na última hora. Tente de novo mais tarde.");
        }
        if (!recentCodes.isEmpty() && now.isBefore(recentCodes.getFirst().getCreatedAt().plus(RESEND_INTERVAL))) {
            throw rateLimited("Acabei de te enviar um código. Espere um minuto para pedir outro.");
        }
    }

    private static ApiException rateLimited(String message) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "LOGIN_CODE_RATE_LIMITED", message);
    }

    private static ApiException invalidCode() {
        return new ApiException(
            HttpStatus.UNAUTHORIZED,
            "INVALID_LOGIN_CODE",
            "Código inválido ou vencido. Confira o número ou peça um código novo."
        );
    }
}
