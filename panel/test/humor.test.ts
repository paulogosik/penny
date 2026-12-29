import { describe, expect, test } from "vitest";
import { moodOf, remarkOf } from "../src/lib/mood";
import { categoria, dezembro, mes } from "./support/dados";

describe("humor do Penny", () => {
  test("mês vazio, ele dorme", () => {
    expect(moodOf(mes("2026-12", 0))).toBe("sleepy");
  });

  test("com renda e saldo positivo, fica feliz", () => {
    expect(moodOf({ ...dezembro, byCategory: [categoria("Mercado", 100, 200, 50)] })).toBe("happy");
  });

  test("gastou mais do que recebeu ou passou de um orçamento, fica preocupado", () => {
    expect(moodOf({ ...dezembro, byCategory: [], balance: -1 })).toBe("worried");
    expect(moodOf({ ...dezembro, byCategory: [categoria("Lazer", 50, 40, 125)] })).toBe("worried");
  });

  test("quem não registra renda não leva bronca por saldo negativo", () => {
    expect(moodOf(mes("2026-12", 500))).toBe("happy");
  });
});

describe("frase do Penny", () => {
  const tranquilo = { ...dezembro, byCategory: [categoria("Mercado", 100, 200, 50)] };

  test("diz qual orçamento passou", () => {
    expect(remarkOf({ ...tranquilo, byCategory: [categoria("Mercado", 100, 200, 50), categoria("Lazer", 50, 40, 125)] })).toBe(
      "Lazer passou do orçamento.",
    );
  });

  test("com vários estourados, cita o que mais passou e conta os outros", () => {
    const byCategory = [categoria("Lazer", 50, 40, 125), categoria("Mercado", 500, 200, 250), categoria("Saúde", 30, 10, 300)];
    expect(remarkOf({ ...tranquilo, byCategory })).toBe("Mercado e mais 2 passaram do orçamento.");
  });

  test("no limite exato, ainda está tudo certo", () => {
    expect(remarkOf({ ...tranquilo, byCategory: [categoria("Lazer", 40, 40, 100)] })).toBe("Tudo sob controle.");
  });

  test("sem estourar orçamento, avisa quando saiu mais do que entrou", () => {
    expect(remarkOf({ ...tranquilo, balance: -1 })).toBe("Saiu mais do que entrou.");
  });

  test("mês vazio e mês tranquilo", () => {
    expect(remarkOf(mes("2026-12", 0))).toBe("Nada por aqui ainda. Me chama quando gastar.");
    expect(remarkOf(tranquilo)).toBe("Tudo sob controle.");
  });
});
