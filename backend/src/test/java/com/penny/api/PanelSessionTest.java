package com.penny.api;

import com.penny.support.IntegrationTest;
import com.penny.support.MutableClock;
import com.penny.web.SessionCookies;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PanelSessionTest extends IntegrationTest {

    private static final Instant START = MutableClock.DEFAULT_INSTANT;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void sessionOpensThePanelRoutesWithoutTheTelegramHeader() throws Exception {
        long user = registerUser();
        Cookie session = logIn(user);

        mvc.perform(get("/api/me").cookie(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.telegramUserId").value(user));
        String json = "{\"categoryId\":\"%s\",\"amount\":12.5,\"description\":\"Café\",\"occurredOn\":\"2026-10-13\"}"
            .formatted(categoryId(user, "Mercado"));
        mvc.perform(post("/api/expenses").cookie(session).contentType(MediaType.APPLICATION_JSON).content(json))
            .andExpect(status().isCreated());
        for (String url : List.of(
            "/api/expenses", "/api/expense-categories", "/api/income-categories", "/api/credit-cards", "/api/installment-plans",
            "/api/incomes", "/api/recurring-expenses", "/api/recurring-incomes", "/api/goals", "/api/dashboard?month=2026-10"
        )) {
            mvc.perform(get(url).cookie(session)).andExpect(status().isOk());
        }

        getAs(user, "/api/expenses").andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void sessionLastsThirtyDays() throws Exception {
        long user = registerUser();
        Cookie session = logIn(user);

        clock.set(START.plus(Duration.ofDays(30)).minusSeconds(1));
        mvc.perform(get("/api/me").cookie(session)).andExpect(status().isOk());
        clock.set(START.plus(Duration.ofDays(30)));
        notAuthenticated(mvc.perform(get("/api/me").cookie(session)));
    }

    @Test
    void unknownOrEmptySessionsAreRejectedEvenWithAValidHeader() throws Exception {
        long user = registerUser();
        logIn(user);

        for (String token : List.of("", " ", "token-inventado", "a".repeat(5000))) {
            Cookie forged = new Cookie(SessionCookies.NAME, token);
            notAuthenticated(mvc.perform(get("/api/me").cookie(forged)));
            notAuthenticated(mvc.perform(get("/api/me").cookie(forged).header(HEADER, user)));
        }
    }

    @Test
    void staleSessionCookieDoesNotBlockANewLogin() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        Cookie expired = logIn(user);
        clock.set(START.plus(Duration.ofDays(31)));

        for (Cookie stale : List.of(expired, new Cookie(SessionCookies.NAME, "token-inventado"))) {
            clock.set(clock.instant().plusSeconds(60));
            mvc.perform(post("/api/auth/code").cookie(stale).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"phoneNumber\":\"%s\"}".formatted(phone)))
                .andExpect(status().isOk());
            Cookie renewed = mvc.perform(post("/api/auth/verify").cookie(stale).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"phoneNumber\":\"%s\",\"code\":\"%s\"}".formatted(phone, loginCodes.lastCodeFor(user))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getCookie(SessionCookies.NAME);
            mvc.perform(get("/api/me").cookie(new Cookie(SessionCookies.NAME, renewed.getValue())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telegramUserId").value(user));
        }
    }

    @Test
    void requestsWithoutSessionAndHeaderAreNotAuthenticated() throws Exception {
        notAuthenticated(mvc.perform(get("/api/me")));
        notAuthenticated(mvc.perform(get("/api/expenses")));
        notAuthenticated(mvc.perform(get("/api/me").cookie(new Cookie("outro_cookie", "valor"))));
    }

    @Test
    void sessionWinsOverTheTelegramHeader() throws Exception {
        long owner = registerUser();
        long other = registerUser();
        Cookie session = logIn(owner);

        mvc.perform(get("/api/me").cookie(session).header(HEADER, other))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.telegramUserId").value(owner));
    }

    @Test
    void eachLoginCreatesAnIndependentSessionAndLogoutEndsOnlyItsOwn() throws Exception {
        long user = registerUser();
        Cookie phone = logIn(user);
        clock.set(START.plusSeconds(60));
        Cookie computer = logIn(user);
        assertThat(phone.getValue()).isNotEqualTo(computer.getValue());
        mvc.perform(get("/api/me").cookie(phone)).andExpect(status().isOk());
        mvc.perform(get("/api/me").cookie(computer)).andExpect(status().isOk());

        String setCookie = mvc.perform(post("/api/auth/logout").cookie(phone))
            .andExpect(status().isNoContent())
            .andReturn().getResponse().getHeader("Set-Cookie");

        List<String> attributes = Arrays.asList(setCookie.split("; "));
        assertThat(attributes).contains(SessionCookies.NAME + "=", "Max-Age=0", "Path=/api", "HttpOnly", "Secure", "SameSite=Strict");
        notAuthenticated(mvc.perform(get("/api/me").cookie(phone)));
        mvc.perform(get("/api/me").cookie(computer)).andExpect(status().isOk());
    }

    @Test
    void logoutWithoutAValidSessionStillSucceeds() throws Exception {
        mvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/logout").cookie(new Cookie(SessionCookies.NAME, "token-inventado")))
            .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/logout").cookie(new Cookie(SessionCookies.NAME, "")))
            .andExpect(status().isNoContent());
    }

    @Test
    void registrationAndPhoneChangesStayExclusiveToTheBot() throws Exception {
        long user = registerUser();
        Cookie session = logIn(user);

        mvc.perform(put("/api/me/phone").cookie(session).contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumber\":\"+5511900000001\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("MISSING_HEADER"));
        mvc.perform(put("/api/me").cookie(session).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Outro Nome\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("MISSING_HEADER"));

        getAs(user, "/api/me")
            .andExpect(jsonPath("$.phoneNumber").value(uniquePhoneNumber(user)))
            .andExpect(jsonPath("$.name").value("Pessoa Teste"));
    }

    @Test
    void tokenIsNeverStoredInPlainTextAndExpiredSessionsAreRemovedOnLogin() throws Exception {
        long user = registerUser();
        Cookie session = logIn(user);

        List<String> rows = storedSessions(user);
        assertThat(rows).hasSize(1);
        assertThat(rows.getFirst()).doesNotContain(session.getValue());

        clock.set(START.plus(Duration.ofDays(29)));
        logIn(user);
        assertThat(storedSessions(user)).hasSize(2);
        clock.set(START.plus(Duration.ofDays(31)));
        logIn(user);
        assertThat(storedSessions(user)).hasSize(2);
        notAuthenticated(mvc.perform(get("/api/me").cookie(session)));
    }

    private void notAuthenticated(ResultActions result) throws Exception {
        result.andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("NOT_AUTHENTICATED"));
    }

    private List<String> storedSessions(long telegramUserId) {
        return jdbc.queryForList(
            "select row_to_json(s)::text from panel_sessions s join users u on u.id = s.user_id where u.telegram_user_id = ?",
            String.class,
            telegramUserId
        );
    }
}
