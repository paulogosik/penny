package com.penny.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.penny.support.Concurrency;
import com.penny.support.IntegrationTest;
import com.penny.support.MutableClock;
import com.penny.web.SessionCookies;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(OutputCaptureExtension.class)
class LoginVerificationTest extends IntegrationTest {

    private static final Instant START = MutableClock.DEFAULT_INSTANT;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void rightCodeReturnsTheUserAndASessionCookie(CapturedOutput output) throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);

        MockHttpServletResponse response = verifyLoginCode(phone, code).andExpect(status().isOk()).andReturn().getResponse();

        JsonNode profile = body(getAs(user, "/api/me"));
        assertThat(objectMapper.readTree(response.getContentAsString())).isEqualTo(profile);
        assertThat(response.getHeaders("Set-Cookie")).hasSize(1);
        assertThat(response.getHeader("Set-Cookie")).startsWith("penny_session=");
        List<String> attributes = Arrays.asList(response.getHeader("Set-Cookie").split("; "));
        assertThat(attributes).contains("HttpOnly", "Secure", "SameSite=Strict", "Path=/api", "Max-Age=2592000");
        assertThat(attributes).noneMatch(attribute -> attribute.startsWith("Domain="));
        String token = response.getCookie(SessionCookies.NAME).getValue();
        assertThat(token).hasSizeGreaterThanOrEqualTo(32);
        assertThat(response.getContentAsString()).doesNotContain(token);
        assertThat(output.getAll()).doesNotContain(token, code);
    }

    @Test
    void phoneIsNormalizedWhenVerifyingToo() throws Exception {
        long user = registerUser();
        String code = requestCode(user);

        verifyLoginCode(uniquePhoneNumber(user).substring(1), code).andExpect(status().isOk());
        verifyLoginCode("123", code)
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("INVALID_PHONE_NUMBER"));
    }

    @Test
    void everyRefusalLooksTheSame() throws Exception {
        long withoutCode = registerUser();
        long unregistered = registerUserWithoutPhone();
        long wrong = registerUser();
        long used = registerUser();
        long expired = registerUser();
        String wrongCode = differentFrom(requestCode(wrong));
        String usedCode = requestCode(used);
        verifyLoginCode(uniquePhoneNumber(used), usedCode).andExpect(status().isOk());
        String expiredCode = requestCode(expired);

        Set<String> bodies = new HashSet<>();
        bodies.add(refused(verifyLoginCode(uniquePhoneNumber(withoutCode), "123456")));
        bodies.add(refused(verifyLoginCode(uniquePhoneNumber(unregistered), "123456")));
        bodies.add(refused(verifyLoginCode(uniquePhoneNumber(wrong), wrongCode)));
        bodies.add(refused(verifyLoginCode(uniquePhoneNumber(used), usedCode)));
        clock.set(START.plusSeconds(300));
        bodies.add(refused(verifyLoginCode(uniquePhoneNumber(expired), expiredCode)));

        assertThat(bodies).hasSize(1);
    }

    @Test
    void codeWorksUntilTheLastSecondOfItsFiveMinutes() throws Exception {
        long user = registerUser();
        long late = registerUser();
        String code = requestCode(user);
        String lateCode = requestCode(late);

        clock.set(START.plusSeconds(299));
        verifyLoginCode(uniquePhoneNumber(user), code).andExpect(status().isOk());
        clock.set(START.plusSeconds(300));
        refused(verifyLoginCode(uniquePhoneNumber(late), lateCode));
    }

    @Test
    void codeWorksOnlyOnceEvenWhenSentTwiceAtTheSameTime() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);

        List<Integer> statuses = Concurrency.runTogether(8, () -> verifyLoginCode(phone, code).andReturn().getResponse().getStatus());

        assertThat(statuses).containsOnly(200, 401).containsOnlyOnce(200);
        assertThat(sessionsOf(user)).isEqualTo(1);
    }

    @Test
    void theFifthAttemptIsStillAccepted() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);
        for (int attempt = 0; attempt < 4; attempt++) {
            refused(verifyLoginCode(phone, differentFrom(code)));
        }

        verifyLoginCode(phone, code).andExpect(status().isOk());
        refused(verifyLoginCode(phone, code));
    }

    @Test
    void expiredCodeIsReportedAsInvalidEvenAfterFiveWrongAttempts() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);
        for (int attempt = 0; attempt < 5; attempt++) {
            refused(verifyLoginCode(phone, differentFrom(code)));
        }

        clock.set(START.plusSeconds(299));
        verifyLoginCode(phone, code).andExpect(status().isTooManyRequests());
        clock.set(START.plusSeconds(300));
        refused(verifyLoginCode(phone, code));
    }

    @Test
    void afterFiveWrongAttemptsEvenTheRightCodeIsRefusedUntilANewOneIsSent(CapturedOutput output) throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);
        for (int attempt = 0; attempt < 5; attempt++) {
            refused(verifyLoginCode(phone, differentFrom(code)));
        }

        verifyLoginCode(phone, code)
            .andExpect(status().isTooManyRequests())
            .andExpect(jsonPath("$.code").value("TOO_MANY_LOGIN_ATTEMPTS"))
            .andExpect(jsonPath("$.message").value(containsString("código")))
            .andExpect(cookie().doesNotExist(SessionCookies.NAME));
        assertThat(sessionsOf(user)).isZero();
        assertThat(output.getAll()).doesNotContain(code);

        clock.set(START.plusSeconds(60));
        String newCode = requestCode(user);
        refused(verifyLoginCode(phone, differentFrom(newCode)));
        verifyLoginCode(phone, newCode).andExpect(status().isOk());
    }

    @Test
    void simultaneousGuessesCannotExceedFiveAttempts() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);
        String wrong = differentFrom(code);

        List<Integer> statuses = Concurrency.runTogether(12, () -> verifyLoginCode(phone, wrong).andReturn().getResponse().getStatus());

        assertThat(statuses).containsOnly(401, 429);
        assertThat(Collections.frequency(statuses, 401)).isEqualTo(5);
        verifyLoginCode(phone, code).andExpect(status().isTooManyRequests());
    }

    @Test
    void onlyTheLastCodeIsValid() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String first = requestCode(user);
        clock.set(START.plusSeconds(60));
        String second = requestCode(user);

        refused(verifyLoginCode(phone, first));
        verifyLoginCode(phone, second).andExpect(status().isOk());
        refused(verifyLoginCode(phone, first));
    }

    @Test
    void codeFromOneAccountDoesNotOpenAnother() throws Exception {
        long owner = registerUser();
        long intruder = registerUser();
        requestCode(owner);
        String intruderCode = requestCode(intruder);

        refused(verifyLoginCode(uniquePhoneNumber(owner), intruderCode));
        assertThat(sessionsOf(owner)).isZero();
        verifyLoginCode(uniquePhoneNumber(intruder), intruderCode)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.telegramUserId").value(intruder));
    }

    @Test
    void malformedCodesAreRejectedWithoutSpendingAttempts() throws Exception {
        long user = registerUser();
        String phone = uniquePhoneNumber(user);
        String code = requestCode(user);

        for (String malformed : List.of("", "12345", "1234567", "12a456", " 123456", "123456\n", "１２３４５６", "-12345")) {
            verifyLoginCode(phone, malformed)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.code").exists());
        }
        postJson("/api/auth/verify", "{\"phoneNumber\":\"%s\"}".formatted(phone))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.fields.code").exists());
        postJson("/api/auth/verify", "{\"code\":\"123456\"}")
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.fields.phoneNumber").exists());

        verifyLoginCode(phone, code).andExpect(status().isOk());
    }

    private String requestCode(long user) throws Exception {
        requestLoginCode(uniquePhoneNumber(user)).andExpect(status().isOk());
        return loginCodes.lastCodeFor(user);
    }

    private String refused(ResultActions result) throws Exception {
        return result
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("INVALID_LOGIN_CODE"))
            .andExpect(cookie().doesNotExist(SessionCookies.NAME))
            .andReturn().getResponse().getContentAsString();
    }

    private int sessionsOf(long telegramUserId) {
        return jdbc.queryForObject(
            "select count(*) from panel_sessions s join users u on u.id = s.user_id where u.telegram_user_id = ?",
            Integer.class,
            telegramUserId
        );
    }

    private static String differentFrom(String code) {
        return (code.charAt(0) == '9' ? "0" : "9") + code.substring(1);
    }
}
