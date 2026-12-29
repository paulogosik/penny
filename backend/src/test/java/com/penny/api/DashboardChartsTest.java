package com.penny.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.penny.support.IntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DashboardChartsTest extends IntegrationTest {

    private long user;

    @BeforeEach
    void createAccount() throws Exception {
        user = registerUser();
    }

    @Test
    void dailyTotalsCoverTheMonthAndThePreviousOneInOrder() throws Exception {
        spend(user, "30.00", "2026-10-31");
        spend(user, "10.50", "2026-10-01");
        spend(user, "9.50", "2026-10-01");
        spend(user, "70.00", "2026-09-30");
        spend(user, "5.00", "2026-09-01");
        spend(user, "999.00", "2026-08-31");
        spend(user, "888.00", "2026-11-01");

        JsonNode dashboard = dashboard("2026-10");

        assertThat(days(dashboard.path("daily"))).containsExactly("2026-10-01=20.00", "2026-10-31=30.00");
        assertThat(days(dashboard.path("previousDaily"))).containsExactly("2026-09-01=5.00", "2026-09-30=70.00");
    }

    @Test
    void historyHasSixMonthsEndingInTheRequestedOneIncludingEmptyMonths() throws Exception {
        spend(user, "100.00", "2026-08-15");
        spend(user, "50.00", "2026-10-02");
        spend(user, "777.00", "2026-11-02");
        spend(user, "666.00", "2026-04-30");
        earn(user, "3000.00", "2026-08-05");
        earn(user, "200.00", "2026-05-01");

        assertThat(months(dashboard("2026-10"))).containsExactly(
            "2026-05 200.00 0.00",
            "2026-06 0.00 0.00",
            "2026-07 0.00 0.00",
            "2026-08 3000.00 100.00",
            "2026-09 0.00 0.00",
            "2026-10 0.00 50.00"
        );
    }

    @Test
    void historyCrossesTheYear() throws Exception {
        assertThat(months(dashboard("2027-02"))).extracting(month -> month.substring(0, 7))
            .containsExactly("2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02");
    }

    @Test
    void chartsMatchTheTotalsAndIgnoreOtherAccounts() throws Exception {
        long other = registerUser();
        spend(other, "5000.00", "2026-10-05");
        earn(other, "9000.00", "2026-10-05");
        spend(user, "12.34", "2026-10-05");
        earn(user, "56.78", "2026-10-05");

        JsonNode dashboard = dashboard("2026-10");

        assertThat(days(dashboard.path("daily"))).containsExactly("2026-10-05=12.34");
        assertThat(months(dashboard).getLast()).isEqualTo("2026-10 56.78 12.34");
        assertThat(dashboard.path("totalExpenses").decimalValue()).isEqualByComparingTo("12.34");
        assertThat(dashboard.path("totalIncome").decimalValue()).isEqualByComparingTo("56.78");
    }

    private JsonNode dashboard(String month) throws Exception {
        return body(getAs(user, "/api/dashboard?month=" + month).andExpect(status().isOk()));
    }

    private void spend(long owner, String amount, String date) throws Exception {
        String json = "{\"categoryId\":\"%s\",\"amount\":%s,\"description\":\"Gasto\",\"occurredOn\":\"%s\"}"
            .formatted(categoryId(owner, "Mercado"), amount, date);
        postAs(owner, "/api/expenses", json).andExpect(status().isCreated());
    }

    private void earn(long owner, String amount, String date) throws Exception {
        String json = "{\"categoryId\":\"%s\",\"amount\":%s,\"description\":\"Renda\",\"receivedOn\":\"%s\"}"
            .formatted(incomeCategoryId(owner, "Salário"), amount, date);
        postAs(owner, "/api/incomes", json).andExpect(status().isCreated());
    }

    private static List<String> days(JsonNode days) {
        List<String> found = new ArrayList<>();
        days.forEach(day -> found.add(day.path("date").asText() + "=" + day.path("total").decimalValue().setScale(2)));
        return found;
    }

    private static List<String> months(JsonNode dashboard) {
        List<String> found = new ArrayList<>();
        dashboard.path("history").forEach(month -> found.add("%s %s %s".formatted(
            month.path("month").asText(),
            month.path("income").decimalValue().setScale(2),
            month.path("expenses").decimalValue().setScale(2)
        )));
        return found;
    }
}
