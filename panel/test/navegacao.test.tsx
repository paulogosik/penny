import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, json, vazio } from "./support/backend";
import { dezembro, gasto, pagina, usuario } from "./support/dados";
import { abrirPainel, botao, campoCodigo, campoTelefone, codigoEnviado, endereco, fixarHoje, linhaDe, pessoa, prepararGastos, regiaoDados, regiaoGastos, semSessao } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  prepararGastos(backend).quando("GET /api/income-categories", json(200, [])).quando("GET /api/dashboard", json(200, dezembro)).quando("GET /api/expenses", json(200, pagina([gasto("Feira")])));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const menu = () => screen.findByRole("navigation", { name: "Principal" });
const link = async (name: string) => within(await menu()).getByRole("link", { name });

async function entrarDeNovo(eu = pessoa()) {
  backend.quando("POST /api/auth/code", codigoEnviado).quando("POST /api/auth/verify", json(200, usuario));
  await eu.type(await campoTelefone(), "11987654321");
  await eu.click(botao("Receber código"));
  await eu.type(await campoCodigo(), "123456");
  await eu.click(botao("Entrar"));
}

describe("páginas", () => {
  test("o menu leva a cada página e marca a que está aberta", async () => {
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    expect(await link("Resumo")).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe("Resumo · Penny");

    await eu.click(await link("Gastos"));
    expect(await linhaDe("Feira")).toBeVisible();
    expect(endereco()).toBe("/gastos");
    expect(await link("Gastos")).toHaveAttribute("aria-current", "page");
    expect(await link("Resumo")).not.toHaveAttribute("aria-current");
    expect(document.title).toBe("Gastos · Penny");

    await eu.click(await link("Categorias"));
    expect(await screen.findByRole("heading", { level: 1, name: "Categorias" })).toBeVisible();
    expect(endereco()).toBe("/categorias");
    expect(await link("Categorias")).toHaveAttribute("aria-current", "page");
    expect(await link("Gastos")).not.toHaveAttribute("aria-current");
    expect(document.title).toBe("Categorias · Penny");

    await eu.click(await link("Resumo"));
    expect(await regiaoDados()).toHaveTextContent("R$ 1.250,50");
    expect(endereco()).toBe("/");
    expect(backend.para("GET /api/me")).toHaveLength(1);
  });

  test("recarregar em uma página interna continua nela", async () => {
    abrirPainel("/gastos");
    expect(await linhaDe("Feira")).toBeVisible();
    expect(backend.para("GET /api/dashboard")).toHaveLength(0);
  });

  test("o botão voltar do navegador volta de página", async () => {
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(await link("Gastos"));
    await linhaDe("Feira");

    act(() => window.history.back());

    expect(await regiaoDados()).toBeVisible();
    expect(endereco()).toBe("/");
  });

  test.each(["/nada", "/gastos/123", "/categorias/x"])("endereço desconhecido (%s) leva ao resumo", async (caminho) => {
    abrirPainel(caminho);

    expect(await regiaoDados()).toBeVisible();
    expect(endereco()).toBe("/");
  });

  test("o login não mostra o menu nem o título de outra página", async () => {
    backend.quando("GET /api/me", semSessao);
    abrirPainel("/gastos");

    await campoTelefone();
    expect(screen.queryByRole("navigation", { name: "Principal" })).not.toBeInTheDocument();
    expect(document.title).toBe("Penny");
    expect(backend.para("GET /api/expenses")).toHaveLength(0);
  });
});

test("o menu tem todas as páginas, na ordem", async () => {
  abrirPainel();
  const links = within(await menu()).getAllByRole("link");
  expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
    ["Resumo", "/"],
    ["Gastos", "/gastos"],
    ["Rendas", "/rendas"],
    ["Cartões", "/cartoes"],
    ["Parcelamentos", "/parcelamentos"],
    ["Recorrentes", "/recorrentes"],
    ["Metas", "/metas"],
    ["Categorias", "/categorias"],
  ]);
});

describe("sair e sessão vencida", () => {
  test("sair funciona em qualquer página e limpa os filtros do endereço", async () => {
    backend.quando("POST /api/auth/logout", vazio());
    const eu = pessoa();
    abrirPainel("/gastos?mes=2026-11&categoria=cat-Mercado");
    await linhaDe("Feira");

    await eu.click(botao("Sair"));

    expect(await campoTelefone()).toBeVisible();
    expect(endereco()).toBe("/");
    expect(document.title).toBe("Penny");
    expect(document.body).not.toHaveTextContent(/Feira|R\$/);

    await entrarDeNovo(eu);
    expect(await regiaoDados()).toBeVisible();
  });

  test.each([
    ["listar gastos", "/gastos", "GET /api/expenses"],
    ["carregar categorias do filtro", "/gastos", "GET /api/expense-categories"],
    ["carregar cartões do filtro", "/gastos", "GET /api/credit-cards"],
    ["listar categorias", "/categorias", "GET /api/expense-categories"],
  ])("401 ao %s leva ao login com aviso", async (_caso, caminho, rota) => {
    backend.quando(rota, semSessao);
    abrirPainel(caminho);

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });

  test("ao entrar de novo depois da sessão vencer, volta para onde estava", async () => {
    backend.quando("GET /api/expenses", semSessao, json(200, pagina([gasto("Feira")])));
    abrirPainel("/gastos?mes=2026-11&categoria=cat-Transporte");
    await campoTelefone();

    await entrarDeNovo();

    expect(await linhaDe("Feira")).toBeVisible();
    expect(endereco()).toBe("/gastos?mes=2026-11&categoria=cat-Transporte");
    const pedidos = backend.para("GET /api/expenses");
    expect(pedidos.at(-1)?.parametros.get("categoryId")).toBe("cat-Transporte");
    expect(pedidos.at(-1)?.parametros.get("from")).toBe("2026-11-01");
  });

  test("filtro de outra conta no endereço é ignorado", async () => {
    backend.quando("GET /api/expenses", semSessao, json(200, pagina([gasto("Feira")])));
    abrirPainel("/gastos?categoria=cat-Mercado");
    await campoTelefone();
    backend.quando("GET /api/expense-categories", json(200, []));

    await entrarDeNovo();

    await waitFor(async () => expect(await regiaoGastos()).toBeVisible());
    expect(backend.para("GET /api/expenses").at(-1)?.parametros.has("categoryId")).toBe(false);
  });
});
