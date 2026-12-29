import { afterEach, describe, expect, test, vi } from "vitest";
import { addMonths, formatDate, formatMonth } from "../src/lib/format";
import { currentMonth, isMonth, monthRange } from "../src/lib/month";

afterEach(() => {
  vi.useRealTimers();
});

test("o mês atual é o do fuso da pessoa, não o do navegador", () => {
  vi.useFakeTimers({ now: new Date("2026-12-31T20:00:00Z") });
  expect(currentMonth("America/Sao_Paulo")).toBe("2026-12");
  expect(currentMonth("Asia/Tokyo")).toBe("2027-01");

  vi.setSystemTime(new Date("2027-02-01T01:30:00Z"));
  expect(currentMonth("America/Sao_Paulo")).toBe("2027-01");
  expect(currentMonth("UTC")).toBe("2027-02");
});

test.each([
  ["2026-12", "2026-12-01", "2026-12-31"],
  ["2026-11", "2026-11-01", "2026-11-30"],
  ["2027-02", "2027-02-01", "2027-02-28"],
  ["2028-02", "2028-02-01", "2028-02-29"],
])("%s vai de %s a %s", (mes, from, to) => {
  expect(monthRange(mes)).toEqual({ from, to });
});

describe("em qualquer fuso do navegador", () => {
  const original = process.env.TZ;

  afterEach(() => {
    process.env.TZ = original;
  });

  test.each(["Asia/Tokyo", "America/Sao_Paulo", "Pacific/Kiritimati", "UTC"])("%s não muda datas nem meses", (fuso) => {
    process.env.TZ = fuso;
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(fuso);

    expect(monthRange("2026-11")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(formatMonth("2026-12")).toBe("dezembro de 2026");
    expect(formatDate("2026-12-01")).toBe("01/12/2026");
    expect(formatDate("2026-12-31")).toBe("31/12/2026");
  });
});

describe("mês do endereço", () => {
  test.each(["2026-12", "2026-01", "1999-10"])("aceita %s", (valor) => {
    expect(isMonth(valor)).toBe(true);
  });

  test.each(["", "2026-13", "2026-00", "2026-1", "abc", "2026-12-01", " 2026-12", "26-12", "2026/12", "0000-01"])("recusa %j", (valor) => {
    expect(isMonth(valor)).toBe(false);
  });
});
