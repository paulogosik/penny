import { describe, expect, test } from "vitest";
import { smoothPath } from "../src/lib/smoothPath";
import { cumulative, describePace, paceOf } from "../src/lib/pace";

const dia = (date: string, total: number) => ({ date, total });

test("o acumulado preenche os dias sem gasto e não perde centavos", () => {
  expect(cumulative([dia("2026-12-02", 0.1), dia("2026-12-04", 0.2)], 5)).toEqual([0, 0.1, 0.1, 0.3, 0.3]);
  expect(cumulative([], 3)).toEqual([0, 0, 0]);
});

describe("comparação com o mês passado", () => {
  const daily = [dia("2026-12-05", 100), dia("2026-12-20", 50)];
  const previousDaily = [dia("2026-11-03", 130), dia("2026-11-25", 500)];

  test("no mês atual compara até hoje, ignorando o que ainda vai acontecer", () => {
    const pace = paceOf("2026-12", "2026-12-10", daily, previousDaily);

    expect(pace.day).toBe(10);
    expect(pace.difference).toBe(-30);
    expect(pace.current).toHaveLength(31);
    expect(pace.previous).toHaveLength(30);
    expect(describePace("2026-12", pace)).toEqual({ amount: 30, text: "a menos que no mesmo dia de novembro" });
  });

  test("em mês passado compara os meses inteiros", () => {
    const pace = paceOf("2026-12", "2027-02-01", daily, previousDaily);

    expect(pace.day).toBe(31);
    expect(pace.difference).toBe(-480);
    expect(describePace("2026-12", pace)).toEqual({ amount: 480, text: "a menos que em novembro" });
  });

  test("dia 31 compara com o último dia de um mês mais curto", () => {
    expect(paceOf("2026-12", "2026-12-31", daily, previousDaily).difference).toBe(-480);
  });

  test("gastando mais, e gastando igual", () => {
    expect(describePace("2026-12", paceOf("2026-12", "2026-12-04", [dia("2026-12-01", 200)], previousDaily))).toEqual({
      amount: 70,
      text: "a mais que no mesmo dia de novembro",
    });
    expect(describePace("2026-12", paceOf("2026-12", "2026-12-04", [dia("2026-12-01", 130)], previousDaily))).toEqual({
      amount: null,
      text: "Igual ao mesmo dia de novembro",
    });
  });

  test("sem mês anterior não inventa comparação, e mês futuro também não", () => {
    expect(describePace("2026-12", paceOf("2026-12", "2026-12-10", daily, []))).toEqual({ amount: null, text: "Sem gastos em novembro para comparar" });
    const futuro = paceOf("2027-01", "2026-12-10", [dia("2027-01-05", 100)], daily);
    expect(futuro.day).toBe(0);
    expect(describePace("2027-01", futuro)).toEqual({ amount: null, text: "Já lançado para janeiro" });
  });
});

describe("linha suave", () => {
  test("passa pelos pontos e nunca sai do intervalo dos vizinhos", () => {
    const pontos: [number, number][] = [
      [0, 100],
      [10, 100],
      [20, 40],
      [30, 40],
      [40, 0],
    ];
    const path = smoothPath(pontos);
    const numeros = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map(([numero]) => Number(numero));
    const ys = numeros.filter((_, i) => i % 2 === 1);

    expect(path.startsWith("M0,100")).toBe(true);
    expect(path.endsWith("40,0")).toBe(true);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
    expect(path).not.toMatch(/NaN|Infinity/);
  });

  test("com um ponto ou nenhum não quebra", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([[5, 5]])).toBe("M5,5");
  });
});
