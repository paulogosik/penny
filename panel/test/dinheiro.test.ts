import { describe, expect, test } from "vitest";
import { MAX_AMOUNT, formatAmount, parseMoney } from "../src/lib/money";

describe("valor digitado", () => {
  test.each([
    ["45", 45],
    ["45,9", 45.9],
    ["45,90", 45.9],
    ["1.234,56", 1234.56],
    ["1234,56", 1234.56],
    ["1.234", 1234],
    ["1.234.567", 1234567],
    ["12.50", 12.5],
    ["12.5", 12.5],
    ["R$ 45,00", 45],
    ["R$\u00a01.234,56", 1234.56],
    ["  45,90 ", 45.9],
    ["0", 0],
    ["0,00", 0],
    ["0,05", 0.05],
    ["9.999.999.999,99", 9999999999.99],
    ["10.000.000.000", 10000000000],
  ])("%j → %d", (digitado, esperado) => {
    expect(parseMoney(digitado)).toBe(esperado);
  });

  test.each(["", "   ", "abc", "45 reais", "-5", "10,999", "1.23,45", "1,234.56", "1.234.5", "12.345.67", "1234.567", "12,", ",50", "1,2,3", "R$", "4 5", "1e3", "Infinity"])(
    "recusa %j",
    (digitado) => {
      expect(parseMoney(digitado)).toBeNull();
    },
  );

  test("o maior valor é o que o banco aceita", () => {
    expect(MAX_AMOUNT).toBe(9999999999.99);
  });
});

test("valor para editar sai no formato brasileiro, sem o símbolo, e volta igual", () => {
  expect(formatAmount(1234.56)).toBe("1.234,56");
  expect(formatAmount(45.9)).toBe("45,90");
  expect(formatAmount(1000)).toBe("1.000,00");
  for (const valor of [0.05, 45.9, 1234.56, 9999999999.99]) {
    expect(parseMoney(formatAmount(valor))).toBe(valor);
  }
});
