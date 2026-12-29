package com.penny.api;

import com.penny.support.IntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RemovedItemsEditingTest extends IntegrationTest {

    private long user;

    @BeforeEach
    void createAccount() throws Exception {
        user = registerUser();
    }

    @Test
    void anIncomeKeepsItsRemovedCategoryButCannotMoveToAnotherRemovedOne() throws Exception {
        String salary = incomeCategoryId(user, "Salário");
        String freelance = createIncomeCategory("Freelance");
        String income = created("/api/incomes", incomeJson(salary, "5000.00"));
        created("/api/incomes", incomeJson(freelance, "300.00"));
        remove("/api/income-categories/" + salary);
        remove("/api/income-categories/" + freelance);

        putAs(user, "/api/incomes/" + income, incomeJson(salary, "5100.00"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.amount").value(5100.00))
            .andExpect(jsonPath("$.categoryName").value("Salário"));
        expectArchived(putAs(user, "/api/incomes/" + income, incomeJson(freelance, "5100.00")), "CATEGORY_ARCHIVED");
        expectArchived(postAs(user, "/api/incomes", incomeJson(salary, "1.00")), "CATEGORY_ARCHIVED");
    }

    @Test
    void aFixedExpenseCanBePausedAfterItsCategoryAndCardWereRemoved() throws Exception {
        String housing = categoryId(user, "Moradia");
        String leisure = categoryId(user, "Lazer");
        String nubank = createCard(user, "Nubank", 3, 10);
        String inter = createCard(user, "Inter", 5, 15);
        String rent = created("/api/recurring-expenses", fixedExpenseJson(housing, nubank, true));
        created("/api/recurring-expenses", fixedExpenseJson(leisure, inter, true));
        remove("/api/expense-categories/" + housing);
        remove("/api/expense-categories/" + leisure);
        remove("/api/credit-cards/" + nubank);
        remove("/api/credit-cards/" + inter);

        putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(housing, nubank, false))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false))
            .andExpect(jsonPath("$.categoryName").value("Moradia"))
            .andExpect(jsonPath("$.creditCardName").value("Nubank"));
        putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(housing, null, false))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.creditCardId").isEmpty());
        expectArchived(putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(leisure, null, false)), "CATEGORY_ARCHIVED");
        expectArchived(putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(housing, inter, false)), "CREDIT_CARD_ARCHIVED");
        expectArchived(postAs(user, "/api/recurring-expenses", fixedExpenseJson(housing, null, true)), "CATEGORY_ARCHIVED");
        expectArchived(
            postAs(user, "/api/recurring-expenses", fixedExpenseJson(categoryId(user, "Mercado"), nubank, true)),
            "CREDIT_CARD_ARCHIVED"
        );
    }

    @Test
    void aFixedIncomeKeepsItsRemovedCategoryButCannotMoveToAnotherRemovedOne() throws Exception {
        String salary = incomeCategoryId(user, "Salário");
        String freelance = createIncomeCategory("Freelance");
        String wage = created("/api/recurring-incomes", fixedIncomeJson(salary, true));
        created("/api/recurring-incomes", fixedIncomeJson(freelance, true));
        remove("/api/income-categories/" + salary);
        remove("/api/income-categories/" + freelance);

        putAs(user, "/api/recurring-incomes/" + wage, fixedIncomeJson(salary, false))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false))
            .andExpect(jsonPath("$.categoryName").value("Salário"));
        expectArchived(putAs(user, "/api/recurring-incomes/" + wage, fixedIncomeJson(freelance, false)), "CATEGORY_ARCHIVED");
        expectArchived(postAs(user, "/api/recurring-incomes", fixedIncomeJson(salary, true)), "CATEGORY_ARCHIVED");
    }

    @Test
    void editingCannotReferenceAnotherAccount() throws Exception {
        long other = registerUser();
        String salary = incomeCategoryId(user, "Salário");
        String housing = categoryId(user, "Moradia");
        String income = created("/api/incomes", incomeJson(salary, "10.00"));
        String rent = created("/api/recurring-expenses", fixedExpenseJson(housing, null, true));
        String wage = created("/api/recurring-incomes", fixedIncomeJson(salary, true));
        String otherSalary = incomeCategoryId(other, "Salário");

        putAs(user, "/api/incomes/" + income, incomeJson(otherSalary, "10.00")).andExpect(status().isNotFound());
        putAs(user, "/api/recurring-incomes/" + wage, fixedIncomeJson(otherSalary, true)).andExpect(status().isNotFound());
        putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(categoryId(other, "Moradia"), null, true))
            .andExpect(status().isNotFound());
        putAs(user, "/api/recurring-expenses/" + rent, fixedExpenseJson(housing, createCard(other, "Nubank", 3, 10), true))
            .andExpect(status().isNotFound());
    }

    private String createIncomeCategory(String name) throws Exception {
        return created("/api/income-categories", "{\"name\":\"%s\"}".formatted(name));
    }

    private String created(String url, String json) throws Exception {
        return body(postAs(user, url, json).andExpect(status().isCreated())).path("id").asText();
    }

    private void remove(String url) throws Exception {
        deleteAs(user, url).andExpect(status().isNoContent());
    }

    private static void expectArchived(ResultActions result, String code) throws Exception {
        result.andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value(code));
    }

    private static String incomeJson(String category, String amount) {
        return "{\"categoryId\":\"%s\",\"amount\":%s,\"description\":\"Pagamento\",\"receivedOn\":\"2026-10-05\"}".formatted(category, amount);
    }

    private static String fixedExpenseJson(String category, String card, boolean active) {
        return "{\"categoryId\":\"%s\",\"creditCardId\":%s,\"description\":\"Aluguel\",\"amount\":1500,\"dayOfMonth\":5,\"startsOn\":\"2027-01-01\",\"active\":%s}"
            .formatted(category, card == null ? "null" : "\"" + card + "\"", active);
    }

    private static String fixedIncomeJson(String category, boolean active) {
        return "{\"categoryId\":\"%s\",\"description\":\"Salário\",\"amount\":5000,\"dayOfMonth\":5,\"startsOn\":\"2027-01-01\",\"active\":%s}"
            .formatted(category, active);
    }
}
