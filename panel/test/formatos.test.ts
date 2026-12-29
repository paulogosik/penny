import { describe, expect, test } from "vitest";
import { addMonths, formatDate, formatMoney, formatMonth, formatShare } from "../src/lib/format";

const semEspacoFixo = (texto: string) => texto.replace(/\u00a0/g, " ");

test("os testes rodam no fuso de São Paulo, onde uma data lida em UTC volta um dia", () => {
  expect(new Date("2026-12-10").getDate()).toBe(9);
});

describe("dinheiro", () => {
  test.each([
    [0, "R$ 0,00"],
    [1234.56, "R$ 1.234,56"],
    [1250.5, "R$ 1.250,50"],
    [9999999999.99, "R$ 9.999.999.999,99"],
    [-80, "-R$ 80,00"],
  ])("%d → %s", (valor, esperado) => {
    expect(semEspacoFixo(formatMoney(valor))).toBe(esperado);
  });
});

describe("datas", () => {
  test("a data não muda com o fuso do navegador", () => {
    expect(formatDate("2026-12-10")).toBe("10/12/2026");
    expect(formatDate("2027-01-01")).toBe("01/01/2027");
  });

  test("mês por extenso", () => {
    expect(formatMonth("2026-12")).toBe("dezembro de 2026");
    expect(formatMonth("2026-03")).toBe("março de 2026");
    expect(formatMonth("2027-01")).toBe("janeiro de 2027");
  });
});

describe("mês vizinho", () => {
  test.each([
    ["2026-12", 1, "2027-01"],
    ["2027-01", -1, "2026-12"],
    ["2026-09", 1, "2026-10"],
    ["2026-10", -1, "2026-09"],
    ["2026-05", 1, "2026-06"],
  ])("%s %i → %s", (atual, delta, esperado) => {
    expect(addMonths(atual, delta)).toBe(esperado);
  });
});

describe("parte do total", () => {
  test.each([
    [800.5, 1250.5, "64%"],
    [400, 1250.5, "32%"],
    [1250.5, 1250.5, "100%"],
    [1, 1000, "< 1%"],
    [6, 1000, "< 1%"],
    [9.99, 1000, "< 1%"],
    [10, 1000, "1%"],
  ])("%d de %d → %s", (parte, todo, esperado) => {
    expect(formatShare(parte, todo)).toBe(esperado);
  });
});
