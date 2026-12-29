import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CoinJar } from "../src/dashboard/CoinJar";
import { categoria } from "./support/dados";

let fila = new Map<number, FrameRequestCallback>();
let proximo = 1;

beforeEach(() => {
  fila = new Map();
  window.matchMedia = (consulta: string) =>
    ({ matches: false, media: consulta, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList;
  vi.stubGlobal("requestAnimationFrame", (quadro: FrameRequestCallback) => {
    fila.set(proximo, quadro);
    return proximo++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => fila.delete(id));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function rodar(limite: number): number {
  let quadros = 0;
  while (fila.size > 0 && quadros < limite) {
    const agora = [...fila.values()];
    fila.clear();
    for (const quadro of agora) {
      quadro(quadros * 16);
    }
    quadros++;
  }
  return quadros;
}

const cofre = (nomes: string[]) => (
  <MemoryRouter>
    <CoinJar categories={nomes.map((nome, indice) => categoria(nome, 300 - indice * 80))} linkTo={() => "/gastos"} />
  </MemoryRouter>
);

const moedas = (tela: HTMLElement) => [...tela.querySelectorAll<HTMLElement>("[data-size]")];

test("as moedas caem, param e a animação descansa", () => {
  const { container } = render(cofre(["Mercado", "Lazer", "Saúde"]));

  expect(rodar(3000)).toBeGreaterThan(20);
  expect(fila.size).toBe(0);
  for (const moeda of moedas(container)) {
    expect(moeda.style.transform).toMatch(/^translate\(-?[\d.]+px, [\d.]+px\)$/);
  }
});

test("se a moeda segurada some na troca de mês, a animação ainda descansa", () => {
  const { container, rerender } = render(cofre(["Mercado", "Lazer"]));
  rodar(3000);
  const segurada = moedas(container)[1]!;
  segurada.setPointerCapture = () => {};
  fireEvent.pointerDown(segurada, { clientX: 10, clientY: 10, pointerId: 1 });

  rerender(cofre(["Mercado"]));

  expect(rodar(3000)).toBeLessThan(3000);
  expect(fila.size).toBe(0);
});
