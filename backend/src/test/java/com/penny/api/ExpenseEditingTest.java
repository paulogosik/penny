package com.penny.api;

import com.penny.support.IntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ExpenseEditingTest extends IntegrationTest {

    private long user;
    private String mercado;
    private String nubank;

    @BeforeEach
    void createAccount() throws Exception {
        user = registerUser();
        mercado = categoryId(user, "Mercado");
        nubank = createCard(user, "Nubank", 10, 20);
    }

    @Test
    void editingWithoutTouchingCardOrDateKeepsTheOriginalBill() throws Exception {
        String expense = createExpense(mercado, "2026-10-08", nubank, "2026-10-01");
        changeClosingDay(nubank, 5);

        edit(expense, mercado, "250.00", "Feira do mês", "2026-10-08", nubank)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.description").value("Feira do mês"))
            .andExpect(jsonPath("$.amount").value(250.00))
            .andExpect(jsonPath("$.billingMonth").value("2026-10-01"));
    }

    @Test
    void changingTheDateMovesTheBillUsingTheCurrentClosingDay() throws Exception {
        String expense = createExpense(mercado, "2026-10-04", nubank, "2026-10-01");
        changeClosingDay(nubank, 5);

        edit(expense, mercado, "50.00", "Feira", "2026-10-08", nubank)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.billingMonth").value("2026-11-01"));
    }

    @Test
    void changingTheCardMovesTheBillToTheNewCard() throws Exception {
        String inter = createCard(user, "Inter", 3, 12);
        String expense = createExpense(mercado, "2026-10-08", nubank, "2026-10-01");

        edit(expense, mercado, "50.00", "Feira", "2026-10-08", inter)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.creditCardName").value("Inter"))
            .andExpect(jsonPath("$.billingMonth").value("2026-11-01"));
    }

    @Test
    void addingAndRemovingTheCardUpdatesTheBill() throws Exception {
        String expense = createExpense(mercado, "2026-10-08", null, null);

        edit(expense, mercado, "50.00", "Feira", "2026-10-08", nubank)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.billingMonth").value("2026-10-01"));
        edit(expense, mercado, "50.00", "Feira", "2026-10-08", null)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.creditCardId").isEmpty())
            .andExpect(jsonPath("$.billingMonth").isEmpty());
    }

    @Test
    void anExpenseKeepsItsRemovedCategoryButCannotMoveToAnotherRemovedOne() throws Exception {
        String lazer = categoryId(user, "Lazer");
        String expense = createExpense(mercado, "2026-10-08", null, null);
        createExpense(lazer, "2026-10-09", null, null);
        deleteAs(user, "/api/expense-categories/" + mercado).andExpect(status().isNoContent());
        deleteAs(user, "/api/expense-categories/" + lazer).andExpect(status().isNoContent());

        edit(expense, mercado, "61.00", "Feira", "2026-10-08", null)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.amount").value(61.00))
            .andExpect(jsonPath("$.categoryName").value("Mercado"));
        edit(expense, lazer, "61.00", "Feira", "2026-10-08", null)
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("CATEGORY_ARCHIVED"));
    }

    @Test
    void anExpenseKeepsItsRemovedCardButCannotMoveToAnotherRemovedOne() throws Exception {
        String inter = createCard(user, "Inter", 3, 12);
        String expense = createExpense(mercado, "2026-10-08", nubank, "2026-10-01");
        createExpense(mercado, "2026-10-01", inter, "2026-10-01");
        deleteAs(user, "/api/credit-cards/" + nubank).andExpect(status().isNoContent());
        deleteAs(user, "/api/credit-cards/" + inter).andExpect(status().isNoContent());

        edit(expense, mercado, "61.00", "Feira", "2026-10-08", nubank)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.creditCardName").value("Nubank"))
            .andExpect(jsonPath("$.billingMonth").value("2026-10-01"));
        edit(expense, mercado, "61.00", "Feira", "2026-10-11", nubank)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.billingMonth").value("2026-11-01"));
        edit(expense, mercado, "61.00", "Feira", "2026-10-11", inter)
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("CREDIT_CARD_ARCHIVED"));
    }

    @Test
    void newExpensesStillCannotUseRemovedCategoriesOrCards() throws Exception {
        createExpense(mercado, "2026-10-08", nubank, "2026-10-01");
        String lazer = categoryId(user, "Lazer");
        deleteAs(user, "/api/credit-cards/" + nubank).andExpect(status().isNoContent());
        postAs(user, "/api/expenses", expenseJson(lazer, "5.00", "Cinema", "2026-10-08", nubank))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("CREDIT_CARD_ARCHIVED"));

        deleteAs(user, "/api/expense-categories/" + mercado).andExpect(status().isNoContent());
        postAs(user, "/api/expenses", expenseJson(mercado, "5.00", "Pão", "2026-10-08", null))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("CATEGORY_ARCHIVED"));
    }

    @Test
    void editingCannotReferenceAnotherAccount() throws Exception {
        long other = registerUser();
        String expense = createExpense(mercado, "2026-10-08", null, null);

        edit(expense, categoryId(other, "Mercado"), "5.00", "Feira", "2026-10-08", null)
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("CATEGORY_NOT_FOUND"));
        edit(expense, mercado, "5.00", "Feira", "2026-10-08", createCard(other, "Nubank", 10, 20))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("CREDIT_CARD_NOT_FOUND"));
    }

    private String createExpense(String category, String date, String card, String expectedBill) throws Exception {
        ResultActions created = postAs(user, "/api/expenses", expenseJson(category, "50.00", "Feira", date, card))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.billingMonth").value(expectedBill));
        return body(created).path("id").asText();
    }

    private ResultActions edit(String id, String category, String amount, String description, String date, String card) throws Exception {
        return putAs(user, "/api/expenses/" + id, expenseJson(category, amount, description, date, card));
    }

    private void changeClosingDay(String card, int closingDay) throws Exception {
        putAs(user, "/api/credit-cards/" + card, "{\"name\":\"Nubank\",\"closingDay\":%d,\"dueDay\":20}".formatted(closingDay))
            .andExpect(status().isOk());
    }

    private static String expenseJson(String category, String amount, String description, String date, String card) {
        return "{\"categoryId\":\"%s\",\"amount\":%s,\"description\":\"%s\",\"occurredOn\":\"%s\",\"creditCardId\":%s}"
            .formatted(category, amount, description, date, card == null ? "null" : "\"" + card + "\"");
    }
}
