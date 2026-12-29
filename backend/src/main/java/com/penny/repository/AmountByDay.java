package com.penny.repository;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AmountByDay(LocalDate day, BigDecimal total) {
}
