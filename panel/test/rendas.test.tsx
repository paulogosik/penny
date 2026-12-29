import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, arquivaveis, eco, json, pendente, semRede } from "./support/backend";
import { categoriasDeRenda, renda, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, botao, deixarChegar, fixarHoje, itemDe, parametro, pessoa, regiao, semDialogo } from "./support/tela";

const LISTA = "GET /api/incomes";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  backend
    .quando("GET /api/me", json(200, usuario))
    .quando("GET /api/income-categories", arquivaveis(categoriasDeRenda))
    .quando(LISTA, json(200, [renda("Pagamento")]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const pedidos = () => backend.para(LISTA).map((c) => Object.fromEntries(c.parametros));
const titulo = () => screen.getByRole("heading", { level: 1 });

describe("lista", () => {
  test("mostra as rendas do mês atual da pessoa", async () => {
    fixarHoje("2026-12-31T20:00:00Z");
    backend
      .quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" }))
      .quando(LISTA, json(200, [renda("Pagamento", { amount: 5000.5, receivedOn: "2027-01-05" }), renda("Aluguel", { recurringIncomeId: "rf-1", source: "recurring" }), renda("Antiga", { recurringIncomeId: null, source: "recurring" })]));
    abrirPainel("/rendas");

    const item = await itemDe("Rendas", "Pagamento");
    expect(titulo()).toHaveTextContent("janeiro de 2027");
    expect(pedidos()).toEqual([{ from: "2027-01-01", to: "2027-01-31" }]);
    expect(item).toHaveTextContent("Salário");
    expect(item).toHaveTextContent("05/01/2027");
    expect(item).toHaveTextContent("R$ 5.000,50");
    expect(item).not.toHaveTextContent("Renda fixa");
    expect(await itemDe("Rendas", "Aluguel")).toHaveTextContent("Renda fixa");
    expect(await itemDe("Rendas", "Antiga")).not.toHaveTextContent("Renda fixa");
    expect(within(await regiao("Rendas do mês")).getByText("3 rendas")).toBeVisible();
    expect(document.title).toBe("Rendas · Penny");
  });

  test("uma só fica no singular, e mês vazio explica", async () => {
    backend.quando(LISTA, json(200, [renda("Pagamento")]), json(200, []));
    const eu = pessoa();
    abrirPainel("/rendas");
    expect(within(await regiao("Rendas do mês")).getByText("1 renda")).toBeVisible();

    await eu.click(botao("Mês anterior"));

    expect(await screen.findByText("Nenhuma renda neste mês.")).toBeVisible();
    expect(botao("Nova renda")).toBeEnabled();
  });

  test("navega pelos meses pelo endereço, e só vale o último pedido", async () => {
    const novembro = pendente(json(200, [renda("Novembro")]));
    backend.quando(LISTA, json(200, [renda("Dezembro")]), novembro.resposta, json(200, [renda("Outubro")]), json(200, [renda("De volta")]));
    const eu = pessoa();
    abrirPainel("/rendas?mes=2026-12");
    await itemDe("Rendas", "Dezembro");
    await eu.click(botao("Mês anterior"));
    expect(await regiao("Rendas do mês")).toHaveAttribute("aria-busy", "true");
    await eu.click(botao("Mês anterior"));
    await itemDe("Rendas", "Outubro");
    novembro.liberar();
    await deixarChegar();

    expect(await itemDe("Rendas", "Outubro")).toBeVisible();
    expect(parametro("mes")).toBe("2026-10");
    expect(pedidos().at(-1)).toEqual({ from: "2026-10-01", to: "2026-10-31" });

    await eu.click(botao("Voltar ao mês atual"));
    await itemDe("Rendas", "De volta");
    expect(pedidos().at(-1)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    act(() => window.history.back());
    await waitFor(() => expect(titulo()).toHaveTextContent("outubro de 2026"));
  });

  test("mês inválido no endereço é ignorado, e falha tira os dados antigos", async () => {
    backend.quando(LISTA, json(200, [renda("Pagamento")]), semRede());
    const eu = pessoa();
    abrirPainel("/rendas?mes=2026-13");
    await itemDe("Rendas", "Pagamento");
    expect(pedidos()).toEqual([{ from: "2026-12-01", to: "2026-12-31" }]);

    await eu.click(botao("Próximo mês"));

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByText("Pagamento")).not.toBeInTheDocument();
  });
});

describe("diálogo", () => {
  test("cria com hoje já preenchido", async () => {
    fixarHoje("2026-12-31T20:00:00Z");
    backend.quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" })).quando("POST /api/incomes", eco(201, renda("Bônus")));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Nova renda", "Nova renda");
    expect(d.campo("Data")).toHaveValue("2027-01-01");
    expect(d.campo("Data")).toHaveAttribute("type", "date");
    expect(d.campo("Valor")).toHaveAttribute("inputmode", "decimal");
    expect(d.opcoes("Categoria")).toEqual(["Escolha uma categoria", "Freelance", "Salário"]);
    await d.preencher("Descrição", " Bônus ");
    await d.preencher("Valor", "300,5");
    await d.escolher("Categoria", "Freelance");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/incomes").map((c) => c.corpo)).toEqual([
      { categoryId: "cr-Freelance", amount: 300.5, description: "Bônus", receivedOn: "2027-01-01" },
    ]);
  });

  test.each([
    ["criar", "Nova renda", "Nova renda", "POST /api/incomes", "Renda criada. Ela aparece em novembro de 2026."],
    ["editar", "Editar Pagamento", "Editar renda", "PUT /api/incomes/renda-Pagamento", "Renda atualizada. Agora ela aparece em novembro de 2026."],
  ])("%s com data de outro mês diz onde encontrar", async (_acao, nome, titulo, rota, mensagem) => {
    backend.quando(rota, eco(200, renda("Pagamento")));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, nome, titulo);
    await d.preencher("Descrição", "Pagamento");
    await d.preencher("Valor", "10");
    await d.escolher("Categoria", "Salário");
    d.data("Data", "2026-11-30");
    await d.apertar("Salvar");

    expect(await screen.findByText(mensagem)).toBeVisible();
  });

  test("o mês comparado é o da tela, não o atual", async () => {
    const outubro = renda("Pagamento", { receivedOn: "2026-10-05" });
    backend.quando(LISTA, json(200, [outubro])).quando("PUT /api/incomes/renda-Pagamento", eco(200, outubro));
    const eu = pessoa();
    abrirPainel("/rendas?mes=2026-10");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");
    await d.apertar("Salvar");

    expect(await screen.findByText("Renda atualizada.")).toBeVisible();
  });

  test("categoria criada com a tela aberta continua na renda", async () => {
    const nova = renda("Pagamento", { categoryId: "cr-nova", categoryName: "Prêmios" });
    backend.quando(LISTA, json(200, [nova])).quando("PUT /api/incomes/renda-Pagamento", eco(200, nova));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");
    expect(d.opcoes("Categoria")).toContain("Prêmios");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/incomes/renda-Pagamento")[0]?.corpo).toMatchObject({ categoryId: "cr-nova" });
  });

  test("sem escolher a categoria não vai ao backend", async () => {
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Nova renda", "Nova renda");
    expect(d.campo("Categoria")).toHaveValue("");
    await d.preencher("Descrição", "Bônus");
    await d.preencher("Valor", "10");
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(/^Escolha uma categoria\.$/);
    expect(d.campo("Categoria")).toHaveFocus();
    expect(backend.para("POST /api/incomes")).toHaveLength(0);
  });

  test("sem data não vai ao backend", async () => {
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");
    d.data("Data", "");
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Escolha uma data.");
    expect(d.campo("Data")).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });

  test("editar abre com os dados da renda, no formato brasileiro", async () => {
    backend.quando(LISTA, json(200, [renda("Pagamento", { amount: 4321.09 })]));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");

    expect(d.campo("Descrição")).toHaveValue("Pagamento");
    expect(d.campo("Valor")).toHaveValue("4.321,09");
    expect(d.campo("Data")).toHaveValue("2026-12-05");
    expect(d.campo("Categoria")).toHaveValue("cr-Salário");
  });

  test("mantém a categoria removida da própria renda", async () => {
    const antiga = renda("Pagamento", { categoryId: "cr-Aluguel recebido", categoryName: "Aluguel recebido" });
    backend.quando(LISTA, json(200, [antiga])).quando("PUT /api/incomes/renda-Pagamento", json(200, antiga));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");
    expect(d.opcoes("Categoria")).toEqual(["Aluguel recebido (removida)", "Freelance", "Salário"]);
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/incomes/renda-Pagamento")[0]?.corpo).toMatchObject({ categoryId: "cr-Aluguel recebido" });
  });

  test("sem nenhuma categoria de renda, explica o que fazer", async () => {
    backend.quando("GET /api/income-categories", arquivaveis(categoriasDeRenda.slice(0, 1)));
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Nova renda", "Nova renda");
    await d.preencher("Descrição", "Bônus");
    await d.preencher("Valor", "10");
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Crie uma categoria de renda em Categorias primeiro.");
    expect(backend.para("POST /api/incomes")).toHaveLength(0);
  });

  test.each([
    ["Descrição", "", "Digite uma descrição."],
    ["Valor", "abc", "Digite um valor como 45,90."],
    ["Valor", "0", "Digite um valor como 45,90."],
    ["Valor", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j não vai ao backend", async (campo, valor, mensagem) => {
    const eu = pessoa();
    abrirPainel("/rendas");
    const d = await abrirDialogo(eu, "Editar Pagamento", "Editar renda");
    await d.preencher(campo, valor);
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(d.campo(campo)).toBeInvalid();
    expect(d.campo(campo)).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });
});
