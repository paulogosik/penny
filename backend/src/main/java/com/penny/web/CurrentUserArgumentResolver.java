package com.penny.web;

import com.penny.exception.ApiException;
import com.penny.model.User;
import com.penny.service.PanelSessionService;
import com.penny.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.util.Optional;

@Component
public class CurrentUserArgumentResolver implements HandlerMethodArgumentResolver {

    public static final String HEADER = "X-Telegram-User-Id";

    private final UserService userService;
    private final PanelSessionService panelSessions;

    public CurrentUserArgumentResolver(UserService userService, PanelSessionService panelSessions) {
        this.userService = userService;
        this.panelSessions = panelSessions;
    }

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.hasParameterAnnotation(CurrentUser.class) && parameter.getParameterType().equals(User.class);
    }

    @Override
    public User resolveArgument(
        MethodParameter parameter,
        ModelAndViewContainer mavContainer,
        NativeWebRequest webRequest,
        WebDataBinderFactory binderFactory
    ) {
        Optional<String> sessionToken = SessionCookies.read(webRequest.getNativeRequest(HttpServletRequest.class));
        if (sessionToken.isPresent()) {
            return panelSessions.findUser(sessionToken.get()).orElseThrow(CurrentUserArgumentResolver::notAuthenticated);
        }
        String header = webRequest.getHeader(HEADER);
        if (header == null) {
            throw notAuthenticated();
        }
        return userService.getByTelegramUserId(parseTelegramUserId(header));
    }

    public static long parseTelegramUserId(String header) {
        if (header == null || header.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_HEADER", "Cabeçalho obrigatório ausente: " + HEADER + ".");
        }
        long telegramUserId;
        try {
            telegramUserId = Long.parseLong(header.strip());
        } catch (NumberFormatException e) {
            throw invalidHeader();
        }
        if (telegramUserId <= 0) {
            throw invalidHeader();
        }
        return telegramUserId;
    }

    private static ApiException invalidHeader() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_HEADER", "Cabeçalho " + HEADER + " inválido.");
    }

    private static ApiException notAuthenticated() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "NOT_AUTHENTICATED", "Entre no painel para continuar.");
    }
}
