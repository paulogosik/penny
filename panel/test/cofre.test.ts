import { describe, expect, test } from "vitest";
import { type Coin, coinRadii, dropCoins, settle, step } from "../src/lib/coins";

const LARGURA = 520;
const ALTURA = 340;

function conferir(coins: Coin[]) {
  for (const coin of coins) {
    expect(Number.isFinite(coin.x) && Number.isFinite(coin.y)).toBe(true);
    expect(coin.x - coin.r).toBeGreaterThanOrEqual(-0.5);
    expect(coin.x + coin.r).toBeLessThanOrEqual(LARGURA + 0.5);
    expect(coin.y + coin.r).toBeLessThanOrEqual(ALTURA + 0.5);
  }
  for (const [i, a] of coins.entries()) {
    for (const b of coins.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.96);
    }
  }
}

describe("tamanho das moedas", () => {
  test("a área acompanha o valor", () => {
    const [a = 0, b = 0] = coinRadii([400, 100, 300, 250], LARGURA, ALTURA);
    expect((a * a) / (b * b)).toBeCloseTo(4, 1);
  });

  test("gasto minúsculo ainda dá para ver e pegar, e um só não toma tudo", () => {
    const raios = coinRadii([10000, 1], LARGURA, ALTURA);
    expect(Math.min(...raios)).toBeGreaterThanOrEqual(22);
    const [unica = 0] = coinRadii([50], LARGURA, ALTURA);
    expect(unica * 2).toBeLessThan(ALTURA);
    expect(coinRadii([], LARGURA, ALTURA)).toEqual([]);
  });
});

describe("queda", () => {
  test.each([1, 2, 6, 14])("%i moeda(s) param dentro do cofre, sem se atravessar", (quantas) => {
    const valores = Array.from({ length: quantas }, (_, i) => 1000 / (i + 1));
    const coins = settle(dropCoins(valores.map(String), coinRadii(valores, LARGURA, ALTURA), LARGURA), LARGURA, ALTURA);

    expect(coins).toHaveLength(quantas);
    conferir(coins);
  });

  test("as moedas começam acima do cofre e caem", () => {
    const coins = dropCoins(["a", "b"], [40, 30], LARGURA);
    expect(coins.every((coin) => coin.y + coin.r <= 0)).toBe(true);
    const antes = coins.map((coin) => coin.y);
    step(coins, LARGURA, ALTURA);
    expect(coins.every((coin, i) => coin.y > antes[i]!)).toBe(true);
  });

  test("a moeda segurada fica onde a pessoa colocou e empurra as outras", () => {
    const coins = settle(dropCoins(["a", "b"], [50, 50], LARGURA), LARGURA, ALTURA);
    const [a, b] = coins as [Coin, Coin];
    a.x = b.x;
    a.y = b.y;
    const lugar = { x: a.x, y: a.y };
    for (let i = 0; i < 30; i++) {
      step(coins, LARGURA, ALTURA, a.id);
    }
    expect({ x: a.x, y: a.y }).toEqual(lugar);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(95);
  });

  test("depois de parar, a simulação avisa que pode descansar", () => {
    const coins = settle(dropCoins(["a", "b", "c"], [50, 40, 30], LARGURA), LARGURA, ALTURA);
    expect(step(coins, LARGURA, ALTURA)).toBeLessThan(0.6);
  });
});

describe("moeda jogada com força", () => {
  const LARGURA = 520;
  const ALTURA = 380;
  const valores = [2183, 836, 368, 330, 309, 223, 190, 110, 104, 32];

  function cofreAssentado(): Coin[] {
    const raios = coinRadii(valores, LARGURA, ALTURA);
    const moedas = dropCoins(
      valores.map((_, indice) => `c${indice}`),
      raios,
      LARGURA,
    );
    settle(moedas, LARGURA, ALTURA);
    return moedas;
  }

  test("as outras não são atiradas para fora da vista", () => {
    const moedas = cofreAssentado();
    const maior = moedas[0]!;
    let maisAlta = 0;

    for (const [x, y] of [
      [130, 120],
      [400, 300],
      [130, 300],
    ] as const) {
      maior.x = x;
      maior.y = y;
      for (let quadro = 0; quadro < 8; quadro++) {
        step(moedas, LARGURA, ALTURA, maior.id);
        maisAlta = Math.min(maisAlta, ...moedas.map((moeda) => moeda.y + moeda.r));
      }
    }

    expect(maisAlta).toBeGreaterThanOrEqual(0);
  });

  test("em dois segundos todas voltam para dentro e param", () => {
    const moedas = cofreAssentado();
    const maior = moedas[0]!;
    maior.x = 130;
    maior.y = 120;
    for (let quadro = 0; quadro < 6; quadro++) {
      step(moedas, LARGURA, ALTURA, maior.id);
    }
    maior.vx = -26;
    maior.vy = -26;

    for (let quadro = 0; quadro < 120; quadro++) {
      step(moedas, LARGURA, ALTURA, null);
    }

    for (const { x, y, r } of moedas) {
      expect(x).toBeGreaterThanOrEqual(r - 1);
      expect(x).toBeLessThanOrEqual(LARGURA - r + 1);
      expect(y).toBeLessThanOrEqual(ALTURA - r + 1);
      expect(y).toBeGreaterThan(0);
    }
  });
});
