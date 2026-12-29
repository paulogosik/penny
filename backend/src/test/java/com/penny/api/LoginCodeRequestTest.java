package com.penny.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.penny.exception.ApiException;
import com.penny.service.LoginCodeHasher;
import com.penny.support.Concurrency;
import com.penny.support.IntegrationTest;
import com.penny.support.MutableClock;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsStringIgnoringCase;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(OutputCaptureExtension.class)
class LoginCodeRequestTest extends IntegrationTest {

    private static final Instant START = MutableClock.DEFAULT_INSTANT;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void sendsOneSixDigitCodeToTheOwnerOfThePhone(CapturedOutput output) throws Exception {
        long user = registerUser();
        registerUser();

        JsonNode response = body(requestLoginCode(uniquePhoneNumber(user)).andExpect(status().isOk()));

        assertThat(loginCodes.totalSent()).isEqualTo(1);
        assertThat(loginCodes.sentTo(user)).hasSize(1);
        String code = loginCodes.lastCodeFor(user);
        assertThat(code).matches("[0-9]{6}");
        assertThat(Instant.parse(response.path("expiresAt").asText())).isEqualTo(START.plus(Duration.ofMinutes(5)));
        assertThat(response.fieldNames()).toIterable().containsExactly("expiresAt");
        assertThat(output.getAll()).doesNotContain(code);
    }

    @Test
    void phoneIsNormalizedBeforeLookingForTheAccount() throws Exception {
        long user = registerUser();
        String digits = uniquePhoneNumber(user).substring(1);
        String formatted = digits.substring(0, 2) + " (" + digits.substring(2, 4) + ") " + digits.substring(4, 9) + "-" + digits.substring(9);

        requestLoginCode(formatted).andExpect(status().isOk());

        assertThat(loginCodes.sentTo(user)).hasSize(1);
    }

    @Test
    void phoneWithoutAccountIsSentToTheBot() throws Exception {
        long user = registerUserWithoutPhone();

        requestLoginCode(uniquePhoneNumber(user))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("PHONE_NUMBER_NOT_REGISTERED"))
            .andExpect(jsonPath("$.message").value(containsStringIgnoringCase("bot")));

        assertThat(loginCodes.totalSent()).isZero();
    }

    @Test
    void invalidPhonesAreRejectedWithoutSendingAnything() throws Exception {
        requestLoginCode("123")
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("INVALID_PHONE_NUMBER"));
        for (String json : List.of("{}", "{\"phoneNumber\":null}", "{\"phoneNumber\":\"  \"}", "{\"phoneNumber\":\"%s\"}".formatted("1".repeat(33)))) {
            postJson("/api/auth/code", json)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.phoneNumber").exists());
        }
        mvc.perform(get("/api/auth/code")).andExpect(status().isMethodNotAllowed());

        assertThat(loginCodes.totalSent()).isZero();
    }

    @Test
    void anotherCodeCanOnlyBeRequestedAfterAMinuteAndThePreviousOneKeepsWorking() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        requestLoginCode(phone).andExpect(status().isOk());

        requestLoginCode(phone)
            .andExpect(status().isTooManyRequests())
            .andExpect(jsonPath("$.code").value("LOGIN_CODE_RATE_LIMITED"));
        clock.set(START.plusSeconds(59));
        requestLoginCode(phone).andExpect(status().isTooManyRequests());
        assertThat(loginCodes.sentTo(user)).hasSize(1);
        verifyLoginCode(phone, loginCodes.lastCodeFor(user)).andExpect(status().isOk());

        clock.set(START.plusSeconds(60));
        requestLoginCode(phone).andExpect(status().isOk());
        assertThat(loginCodes.sentTo(user)).hasSize(2);
    }

    @Test
    void atMostFiveCodesPerAccountInAnyHour() throws Exception {
        long user = registerUser();
        long other = registerUser();
        String phone = uniquePhoneNumber(user);
        for (int minute = 0; minute < 5; minute++) {
            clock.set(START.plus(Duration.ofMinutes(minute)));
            requestLoginCode(phone).andExpect(status().isOk());
        }

        clock.set(START.plus(Duration.ofMinutes(5)));
        requestLoginCode(phone)
            .andExpect(status().isTooManyRequests())
            .andExpect(jsonPath("$.code").value("LOGIN_CODE_RATE_LIMITED"));
        requestLoginCode(uniquePhoneNumber(other)).andExpect(status().isOk());
        clock.set(START.plusSeconds(3599));
        requestLoginCode(phone).andExpect(status().isTooManyRequests());
        assertThat(loginCodes.sentTo(user)).hasSize(5);

        clock.set(START.plusSeconds(3600));
        requestLoginCode(phone).andExpect(status().isOk());
        clock.set(START.plusSeconds(3659));
        requestLoginCode(phone).andExpect(status().isTooManyRequests());
        assertThat(loginCodes.sentTo(user)).hasSize(6);
    }

    @Test
    void theHourlyLimitSlidesInsteadOfRestartingEveryHour() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        for (int minute : List.of(0, 56, 57, 58, 59, 60)) {
            clock.set(START.plus(Duration.ofMinutes(minute)));
            requestLoginCode(phone).andExpect(status().isOk());
        }

        for (int minute : List.of(61, 90, 115)) {
            clock.set(START.plus(Duration.ofMinutes(minute)));
            requestLoginCode(phone).andExpect(status().isTooManyRequests());
        }
        clock.set(START.plus(Duration.ofMinutes(116)));
        requestLoginCode(phone).andExpect(status().isOk());
    }

    @Test
    void usingTheCodeDoesNotSkipTheOneMinuteWait() throws Exception {
        long user = registerUser();
        logIn(user);

        clock.set(START.plusSeconds(10));
        requestLoginCode(uniquePhoneNumber(user))
            .andExpect(status().isTooManyRequests())
            .andExpect(jsonPath("$.code").value("LOGIN_CODE_RATE_LIMITED"));
        assertThat(loginCodes.sentTo(user)).hasSize(1);
    }

    @Test
    void usingTheCodesDoesNotResetTheHourlyLimit() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        for (int minute = 0; minute < 5; minute++) {
            clock.set(START.plus(Duration.ofMinutes(minute)));
            logIn(user);
        }

        clock.set(START.plus(Duration.ofMinutes(5)));
        requestLoginCode(phone).andExpect(status().isTooManyRequests());
    }

    @Test
    void simultaneousRequestsSendASingleCode() throws Exception {
        for (int round = 0; round < 15; round++) {
            long user = registerUser();
            String phone = uniquePhoneNumber(user);

            List<Integer> statuses = Concurrency.runTogether(5, () -> requestLoginCode(phone).andReturn().getResponse().getStatus());

            assertThat(statuses).containsOnly(200, 429).containsOnlyOnce(200);
            assertThat(loginCodes.sentTo(user)).hasSize(1);
        }
    }

    @Test
    void secondRequestIsRefusedWhileTheFirstIsStillBeingDelivered() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        List<Integer> duringDelivery = new ArrayList<>();
        loginCodes.duringDelivery(() -> {
            if (duringDelivery.isEmpty()) {
                duringDelivery.add(0);
                duringDelivery.set(0, statusOfRequest(phone));
            }
        });

        requestLoginCode(phone).andExpect(status().isOk());

        assertThat(duringDelivery).containsExactly(429);
        assertThat(loginCodes.sentTo(user)).hasSize(1);
    }

    @Test
    void failedDeliveryIsReportedAndDoesNotCountTowardsTheLimits(CapturedOutput output) throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);

        loginCodes.failWith(new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_UNAVAILABLE", "O Telegram não respondeu."));
        for (int attempt = 0; attempt < 6; attempt++) {
            requestLoginCode(phone)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("TELEGRAM_UNAVAILABLE"));
        }
        loginCodes.failWith(new IllegalStateException("falha inesperada"));
        requestLoginCode(phone).andExpect(status().isInternalServerError());
        assertThat(loginCodes.attemptedCodes()).hasSize(7);
        assertThat(output.getAll()).doesNotContain(loginCodes.attemptedCodes());

        loginCodes.recover();
        requestLoginCode(phone).andExpect(status().isOk());
        verifyLoginCode(phone, loginCodes.lastCodeFor(user)).andExpect(status().isOk());
    }

    @Test
    void failedDeliveryKeepsThePreviousCodeValid() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        requestLoginCode(phone).andExpect(status().isOk());

        clock.set(START.plusSeconds(60));
        loginCodes.failWith(new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_UNAVAILABLE", "O Telegram não respondeu."));
        requestLoginCode(phone).andExpect(status().isBadGateway());

        verifyLoginCode(phone, loginCodes.lastCodeFor(user)).andExpect(status().isOk());
    }

    @Test
    void deliveryHappensOutsideTheDatabaseTransaction() throws Exception {
        long user = registerUser();

        requestLoginCode(uniquePhoneNumber(user)).andExpect(status().isOk());

        assertThat(loginCodes.sentTo(user)).hasSize(1);
        assertThat(loginCodes.wasCalledInsideTransaction()).isFalse();
    }

    @Test
    void codeIsNeverStoredInPlainTextAndOldOnesAreRemoved() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        requestLoginCode(phone).andExpect(status().isOk());

        String code = loginCodes.lastCodeFor(user);
        List<String> rows = storedCodes(user);
        assertThat(rows).hasSize(1);
        assertThat(rows.getFirst())
            .doesNotContain(code)
            .contains(new LoginCodeHasher("test-bot-token").hash(userId(user), code));

        clock.set(START.plus(Duration.ofHours(2)));
        requestLoginCode(phone).andExpect(status().isOk());
        assertThat(storedCodes(user)).hasSize(1);
    }

    @Test
    void removingTheUserRemovesCodesAndSessions() throws Exception {
        long user = registerUser();
        UUID userId = userId(user);
        logIn(user);
        assertThat(storedCodes(user)).isNotEmpty();
        assertThat(sessionsOf(userId)).isEqualTo(1);

        jdbc.update("delete from users where id = ?", userId);

        assertThat(jdbc.queryForObject("select count(*) from login_codes where user_id = ?", Integer.class, userId)).isZero();
        assertThat(sessionsOf(userId)).isZero();
    }

    private int statusOfRequest(String phone) {
        try {
            return requestLoginCode(phone).andReturn().getResponse().getStatus();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private UUID userId(long telegramUserId) {
        return jdbc.queryForObject("select id from users where telegram_user_id = ?", UUID.class, telegramUserId);
    }

    private int sessionsOf(UUID userId) {
        return jdbc.queryForObject("select count(*) from panel_sessions where user_id = ?", Integer.class, userId);
    }

    private List<String> storedCodes(long telegramUserId) {
        return jdbc.queryForList(
            "select row_to_json(c)::text from login_codes c join users u on u.id = c.user_id where u.telegram_user_id = ?",
            String.class,
            telegramUserId
        );
    }
}
