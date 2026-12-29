package com.penny.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record DashboardResponse(
    String month,
    BigDecimal totalIncome,
    BigDecimal totalExpenses,
    BigDecimal balance,
    List<CategorySpending> byCategory,
    List<CreditCardBill> creditCardBills,
    List<DailyTotal> daily,
    List<DailyTotal> previousDaily,
    List<MonthTotals> history
) {

    public record DailyTotal(LocalDate date, BigDecimal total) {
    }

    public record MonthTotals(String month, BigDecimal income, BigDecimal expenses) {
    }

    public record CategorySpending(
        UUID categoryId,
        String name,
        String color,
        BigDecimal total,
        BigDecimal monthlyBudget,
        BigDecimal budgetUsedPercent
    ) {
    }

    public record CreditCardBill(
        UUID creditCardId,
        String name,
        LocalDate billingMonth,
        LocalDate dueDate,
        BigDecimal total
    ) {
    }
}
