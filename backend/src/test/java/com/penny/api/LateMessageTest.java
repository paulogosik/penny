package com.penny.api;

import com.penny.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Instant;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LateMessageTest extends IntegrationTest {

    private static final Instant NEXT_MORNING = Instant.parse("2026-10-15T12:00:00Z");
    private static final String ELEVEN_PM_THE_DAY_BEFORE = "2026-10-15T02:00:00Z";

    @Test
    void textSentTheNightBeforeKeepsTheDayItWasSent() throws Exception {
        long user = registerUser();
        clock.set(NEXT_MORNING);

        postAs(user, "/api/messages/text", text(ELEVEN_PM_THE_DAY_BEFORE))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.expense.occurredOn").value("2026-10-14"));

        assertThat(classifier.lastContext().today()).isEqualTo(LocalDate.of(2026, 10, 14));
    }

    @Test
    void photoSentTheNightBeforeKeepsTheDayItWasSent() throws Exception {
        long user = registerUser();
        clock.set(NEXT_MORNING);

        postAs(user, "/api/expenses/photo", photo(ELEVEN_PM_THE_DAY_BEFORE))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.occurredOn").value("2026-10-14"));

        assertThat(classifier.lastContext().today()).isEqualTo(LocalDate.of(2026, 10, 14));
    }

    @Test
    void messageSentSecondsBeforeMidnightBelongsToThatDay() throws Exception {
        long user = registerUser();
        clock.set(Instant.parse("2026-10-15T03:00:04Z"));

        postAs(user, "/api/messages/text", text("2026-10-15T02:59:58Z"))
            .andExpect(jsonPath("$.expense.occurredOn").value("2026-10-14"));
    }

    @Test
    void messageSentAfterMidnightBelongsToTheNewDay() throws Exception {
        long user = registerUser();
        clock.set(NEXT_MORNING);

        postAs(user, "/api/messages/text", text("2026-10-15T03:00:00Z"))
            .andExpect(jsonPath("$.expense.occurredOn").value("2026-10-15"));
    }

    @Test
    void withoutTheSendingTimeTodayComesFromTheServer() throws Exception {
        long user = registerUser();
        clock.set(NEXT_MORNING);

        postAs(user, "/api/messages/text", "{\"text\":\"uber 23,50\"}")
            .andExpect(jsonPath("$.expense.occurredOn").value("2026-10-15"));
        postAs(user, "/api/expenses/photo", "{\"imageBase64\":\"aW1hZ2Vt\",\"mimeType\":\"image/jpeg\"}")
            .andExpect(jsonPath("$.occurredOn").value("2026-10-15"));
    }

    @Test
    void sendingTimeAheadOfTheServerIsNotTrusted() throws Exception {
        long user = registerUser();
        clock.set(NEXT_MORNING);

        postAs(user, "/api/messages/text", text("2027-01-01T12:00:00Z"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.expense.occurredOn").value("2026-10-15"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"ontem", "2026-10-14", "2026-13-40T00:00:00Z"})
    void invalidSendingTimeIsRefusedInTheStandardFormat(String sentAt) throws Exception {
        long user = registerUser();

        postAs(user, "/api/messages/text", text(sentAt))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.message").isNotEmpty());

        assertThat(classifier.lastContext()).isNull();
    }

    private static String text(String sentAt) {
        return "{\"text\":\"uber 23,50\",\"sentAt\":\"%s\"}".formatted(sentAt);
    }

    private static String photo(String sentAt) {
        return "{\"imageBase64\":\"aW1hZ2Vt\",\"mimeType\":\"image/jpeg\",\"sentAt\":\"%s\"}".formatted(sentAt);
    }
}
