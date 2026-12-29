import { act, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { onCoin } from "../src/lib/reactions";
import { BackendFalso, eco, json } from "./support/backend";
import { categoria, dezembro, gasto, pagina } from "./support/dados";
import { abrirPainel, endereco, fixarHoje, parametro, pessoa, prepararGastos, regiaoDados } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  prepararGastos(backend)
    .quando("GET /api/dashboard", json(200, dezembro))
    .quando("GET /api/expenses", json(200, pagina([gasto("Feira")])))
    .quando("GET /api/income-categories", json(200, []));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const texto = (elemento: HTMLElement) => elemento.textContent?.replace(/\u00a0/g, " ") ?? "";

describe("visor do resumo", () => {
  test("o Penny diz o motivo da preocupação", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, byCategory: [categoria("Lazer", 50, 40, 125)] }));
    abrirPainel();

    expect(await regiaoDados()).toHaveTextContent("Lazer passou do orçamento.");
  });

  test("o valor grande é lido inteiro e uma vez só", async () => {
    abrirPainel();

    const gastos = within(await regiaoDados()).getByRole("group", { name: "Gastos" });
    expect(texto(gastos).match(/1\.250,50/g)).toHaveLength(1);
    expect(texto(gastos)).toContain("R$ 1.250,50");
  });

  test("o gráfico tem descrição, e as setas percorrem os dias", async () => {
    const eu = pessoa();
    abrirPainel();
    const grafico = await screen.findByRole("img", { name: /^Gasto acumulado por dia\./ });

    act(() => grafico.focus());
    expect(texto(grafico)).toBe("");
    await eu.keyboard("{ArrowLeft}");
    expect(texto(grafico)).toContain("Até o dia 14");
    await eu.keyboard("{ArrowRight}{ArrowRight}");
    expect(texto(grafico)).toContain("Até o dia 16");

    act(() => grafico.blur());
    expect(texto(grafico)).toBe("");
  });

  test("as setas não passam do primeiro nem do último dia", async () => {
    const eu = pessoa();
    abrirPainel();
    const grafico = await screen.findByRole("img", { name: /^Gasto acumulado por dia\./ });

    act(() => grafico.focus());
    await eu.keyboard("{ArrowLeft>40/}");
    expect(texto(grafico)).toMatch(/Até o dia 1(?!\d)R\$/);
    await eu.keyboard("{ArrowRight>40/}");
    expect(texto(grafico)).toContain("Até o dia 31");
  });
});

describe("cofre de moedas", () => {
  const primeiraMoeda = (dentroDe: HTMLElement) =>
    [...dentroDe.querySelectorAll<HTMLElement>('[aria-hidden="true"] *')].find((elemento) => elemento.style.getPropertyValue("--radius") !== "");

  test("clicar em uma moeda abre os gastos daquela categoria no mês", async () => {
    abrirPainel();
    const dados = await regiaoDados();
    const primeira = dezembro.byCategory[0]!;
    const moeda = primeiraMoeda(dados)!;

    moeda.setPointerCapture = () => {};
    fireEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(moeda, { clientX: 10, clientY: 10, pointerId: 1 });

    await waitFor(() => expect(window.location.pathname).toBe("/gastos"));
    expect(parametro("mes")).toBe("2026-12");
    expect(parametro("categoria")).toBe(primeira.categoryId);
    expect(await screen.findByRole("table", { name: "Gastos" })).toBeVisible();
  });

  test("arrastar uma moeda não sai do resumo", async () => {
    abrirPainel();
    const dados = await regiaoDados();
    const moeda = primeiraMoeda(dados)!;

    moeda.setPointerCapture = () => {};
    fireEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(moeda, { clientX: 90, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(moeda, { clientX: 90, clientY: 40, pointerId: 1 });

    expect(endereco()).toBe("/");
  });

  test("arrastar no instante em que as moedas aparecem também não conta como clique", async () => {
    let arrastou = false;
    const observador = new MutationObserver(() => {
      const moeda = arrastou ? undefined : primeiraMoeda(document.body);
      if (moeda) {
        arrastou = true;
        moeda.setPointerCapture = () => {};
        moeda.dispatchEvent(createEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 }));
        moeda.dispatchEvent(createEvent.pointerMove(moeda, { clientX: 90, clientY: 40, pointerId: 1 }));
        moeda.dispatchEvent(createEvent.pointerUp(moeda, { clientX: 90, clientY: 40, pointerId: 1 }));
      }
    });
    observador.observe(document.body, { childList: true, subtree: true });
    abrirPainel();
    await regiaoDados();
    observador.disconnect();

    expect(arrastou).toBe(true);
    expect(endereco()).toBe("/");
  });
});

describe("entrou e saiu", () => {
  test("mostra os seis meses com os valores e abre o mês escolhido", async () => {
    const eu = pessoa();
    abrirPainel();
    const lista = await screen.findByRole("list", { name: "Entrou e saiu" });
    const meses = within(lista).getAllByRole("button");
    expect(meses).toHaveLength(6);
    expect(meses.filter((mes) => mes.getAttribute("aria-current") === "true")).toEqual([meses[5]]);
    const novembro = dezembro.history[4]!;
    expect(novembro.month).toBe("2026-11");
    expect(texto(meses[4]!)).toMatch(/novembro de 2026.*Entrou R\$.*Saiu R\$/i);

    await eu.click(meses[4]!);

    expect(parametro("mes")).toBe("2026-11");
    await waitFor(() => expect(backend.para("GET /api/dashboard").at(-1)?.parametros.get("month")).toBe("2026-11"));
  });

  test("sem nenhum valor em seis meses, a seção não aparece", async () => {
    const history = dezembro.history.map(({ month }) => ({ month, income: 0, expenses: 0 }));
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, history }));
    abrirPainel();

    await regiaoDados();
    expect(screen.queryByRole("list", { name: "Entrou e saiu" })).not.toBeInTheDocument();
  });
});

describe("menu do celular", () => {
  test("“Mais” abre e fecha, e fecha sozinho ao trocar de página", async () => {
    const eu = pessoa();
    abrirPainel();
    const menu = await screen.findByRole("navigation", { name: "Principal" });
    const mais = within(menu).getByRole("button", { name: "Mais" });
    expect(mais).toHaveAttribute("aria-expanded", "false");

    await eu.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "true");
    await eu.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "false");

    await eu.click(mais);
    await eu.click(within(menu).getByRole("link", { name: "Gastos" }));
    await waitFor(() => expect(mais).toHaveAttribute("aria-expanded", "false"));
  });
});

describe("reação do Penny", () => {
  test("a moeda cai ao salvar, e não ao excluir", async () => {
    const eu = pessoa();
    const caiu = vi.fn();
    const parar = onCoin(caiu);
    backend
      .quando("GET /api/income-categories", json(200, []))
      .quando("POST /api/income-categories", eco(201, { id: "nova", archived: false }))
      .quando("GET /api/expense-categories", json(200, []));
    abrirPainel("/categorias");

    await eu.click(await screen.findByRole("button", { name: "Nova categoria de renda" }));
    await eu.type(screen.getByLabelText("Nome"), "Aluguel");
    backend.quando("GET /api/income-categories", json(200, [{ id: "nova", name: "Aluguel", color: null, archived: false }]));
    await eu.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Categoria de renda criada.")).toBeInTheDocument();
    expect(caiu).toHaveBeenCalledTimes(1);

    backend.quando("DELETE /api/income-categories/nova", () => new Response(null, { status: 204 }));
    await eu.click(await screen.findByRole("button", { name: "Excluir Aluguel" }));
    await eu.click(screen.getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Categoria de renda excluída.")).toHaveFocus();
    expect(caiu).toHaveBeenCalledTimes(1);
    parar();
  });
});
