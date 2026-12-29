import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, arquivaveis, eco, erro, json, pendente } from "./support/backend";
import { cartao, extrato, gasto, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, botao, deixarChegar, endereco, fixarHoje, itemDe, pessoa, regiao, semDialogo, semSessao, campoTelefone } from "./support/tela";

const LISTA = "GET /api/credit-cards";
const nubank = cartao("Nubank", { creditLimit: 5000 });
const inter = cartao("Inter", { closingDay: 25, dueDay: 5 });

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  backend.quando("GET /api/me", json(200, usuario)).quando(LISTA, arquivaveis([cartao("Antigo", { archived: true }), inter, nubank]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

describe("lista de cartões", () => {
  test("mostra dias, limite e o link da fatura, só dos ativos", async () => {
    abrirPainel("/cartoes");

    const item = await itemDe("Cartões", "Nubank");
    expect(item).toHaveTextContent("Fecha dia 3, vence dia 10");
    expect(item).toHaveTextContent("Limite de R$ 5.000,00");
    expect(await itemDe("Cartões", "Inter")).toHaveTextContent("Sem limite informado");
    expect(within(item).getByRole("link", { name: "Ver fatura de Nubank" })).toHaveAttribute("href", "/cartoes/card-Nubank");
    expect(screen.queryByText("Antigo")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Cartões" })).toBeVisible();
    expect(document.title).toBe("Cartões · Penny");
  });

  test("limite zero não é o mesmo que sem limite, e vazio explica", async () => {
    backend.quando(LISTA, json(200, [cartao("Zero", { creditLimit: 0 })]));
    const { unmount } = abrirPainel("/cartoes");
    expect(await itemDe("Cartões", "Zero")).toHaveTextContent("Limite de R$ 0,00");
    unmount();

    backend.quando(LISTA, json(200, []));
    abrirPainel("/cartoes");
    expect(await screen.findByText("Nenhum cartão cadastrado.")).toBeVisible();
    expect(botao("Novo cartão")).toBeEnabled();
  });
});

describe("diálogo de cartão", () => {
  test.each([
    ["vazio", "", null],
    ["zero", "0", 0],
    ["preenchido", "2.500", 2500],
  ])("cria com limite %s", async (_caso, digitado, enviado) => {
    backend.quando("POST /api/credit-cards", eco(201, nubank));
    const eu = pessoa();
    abrirPainel("/cartoes");
    const d = await abrirDialogo(eu, "Novo cartão", "Novo cartão");
    expect(d.dialogo).not.toHaveTextContent("Gastos já lançados");
    expect(d.campo("Nome")).toHaveAttribute("maxlength", "50");
    expect(d.campo("Dia do fechamento")).toHaveAttribute("inputmode", "numeric");
    expect(d.campo("Limite")).toHaveAttribute("inputmode", "decimal");
    await d.preencher("Nome", " C6 ");
    await d.preencher("Dia do fechamento", "31");
    await d.preencher("Dia do vencimento", "1");
    await d.preencher("Limite", digitado);
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/credit-cards").map((c) => c.corpo)).toEqual([{ name: "C6", closingDay: 31, dueDay: 1, creditLimit: enviado }]);
  });

  test("editar avisa que os gastos lançados não mudam, e apagar o limite manda null", async () => {
    backend.quando("PUT /api/credit-cards/card-Nubank", json(200, nubank));
    const eu = pessoa();
    abrirPainel("/cartoes");
    const d = await abrirDialogo(eu, "Editar Nubank", "Editar cartão");
    expect(d.dialogo).toHaveTextContent("Gastos já lançados continuam na fatura em que estavam.");
    expect(d.campo("Limite")).toHaveValue("5.000,00");
    await d.preencher("Limite", "");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/credit-cards/card-Nubank")[0]?.corpo).toEqual({ name: "Nubank", closingDay: 3, dueDay: 10, creditLimit: null });
  });

  test("salvar sem mexer mantém limite vazio e limite zero", async () => {
    for (const creditLimit of [null, 0]) {
      backend.quando(LISTA, json(200, [cartao("Nubank", { creditLimit })])).quando("PUT /api/credit-cards/card-Nubank", json(200, nubank));
      const eu = pessoa();
      const { unmount } = abrirPainel("/cartoes");
      const d = await abrirDialogo(eu, "Editar Nubank", "Editar cartão");
      await d.apertar("Salvar");
      await semDialogo();
      expect(backend.para("PUT /api/credit-cards/card-Nubank").at(-1)?.corpo).toMatchObject({ creditLimit });
      unmount();
    }
  });

  test.each([
    ["Nome", "  ", "Digite um nome."],
    ["Dia do fechamento", "", "Digite um dia de 1 a 31."],
    ["Dia do fechamento", "0", "Digite um dia de 1 a 31."],
    ["Dia do vencimento", "32", "Digite um dia de 1 a 31."],
    ["Dia do vencimento", "5,5", "Digite um dia de 1 a 31."],
    ["Dia do vencimento", "abc", "Digite um dia de 1 a 31."],
    ["Limite", "abc", "Digite um valor como 500,00 ou deixe vazio."],
    ["Limite", "-1", "Digite um valor como 500,00 ou deixe vazio."],
    ["Limite", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j não vai ao backend", async (campo, valor, mensagem) => {
    const eu = pessoa();
    abrirPainel("/cartoes");
    const d = await abrirDialogo(eu, "Editar Nubank", "Editar cartão");
    await d.preencher(campo, valor);
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(d.campo(campo)).toBeInvalid();
    expect(d.campo(campo)).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });

  test("excluir avisa sobre os gastos já lançados", async () => {
    const eu = pessoa();
    abrirPainel("/cartoes");
    const d = await abrirDialogo(eu, "Excluir Nubank", "Excluir cartão?");
    expect(d.dialogo).toHaveTextContent("Nubank");
    expect(d.dialogo).toHaveTextContent("Os gastos já lançados continuam nele.");
  });
});

describe("fatura", () => {
  const rota = (mes: string, id = "card-Nubank") => `GET /api/credit-cards/${id}/statements/${mes}`;
  const compras = [
    gasto("Feira", { amount: 100.5 }),
    gasto("Tênis", { occurredOn: "2026-11-20", installment: { planId: "p", number: 2, count: 6, totalAmount: 600 }, amount: 100 }),
  ];

  test("mostra cartão, vencimento, total e compras, sem botões de alterar", async () => {
    backend.quando(rota("2026-12"), json(200, extrato("Nubank", compras, { total: 987.65 })));
    const eu = pessoa();
    abrirPainel("/cartoes");
    await eu.click(await screen.findByRole("link", { name: "Ver fatura de Nubank" }));

    const dados = await regiao("Fatura do mês");
    expect(endereco()).toBe("/cartoes/card-Nubank");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("dezembro de 2026");
    expect(dados).toHaveTextContent("Nubank");
    expect(dados).toHaveTextContent("10/12/2026");
    expect(dados).toHaveTextContent("R$ 987,65");
    const linhas = within(screen.getByRole("table", { name: "Compras da fatura" })).getAllByRole("row").slice(1);
    expect(linhas).toHaveLength(2);
    expect(linhas[1]).toHaveTextContent(/Tênis.*Mercado.*Parcela 2 de 6.*20\/11\/2026.*R\$ 100,00/);
    expect(screen.queryByRole("button", { name: /^(Editar|Excluir)/ })).not.toBeInTheDocument();
    expect(document.title).toBe("Fatura · Penny");
    expect(within(screen.getByRole("navigation", { name: "Principal" })).getByRole("link", { name: "Cartões" })).toHaveAttribute("aria-current", "page");

    await eu.click(screen.getByRole("link", { name: "Voltar para cartões" }));
    expect(await itemDe("Cartões", "Nubank")).toBeVisible();
  });

  test("navega pelos meses da fatura e ignora resposta atrasada e mês inválido", async () => {
    const novembro = pendente(json(200, extrato("Nubank", [gasto("Novembro")], { billingMonth: "2026-11-01", dueDate: "2026-11-10" })));
    backend
      .quando(rota("2026-12"), json(200, extrato("Nubank", [gasto("Dezembro")])))
      .quando(rota("2026-11"), novembro.resposta)
      .quando(rota("2026-10"), json(200, extrato("Nubank", [], { billingMonth: "2026-10-01", dueDate: "2026-10-10" })));
    const eu = pessoa();
    abrirPainel("/cartoes/card-Nubank?mes=abc");
    expect(await regiao("Fatura do mês")).toHaveTextContent("Dezembro");

    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Mês anterior"));
    expect(await screen.findByText("Nenhuma compra nesta fatura.")).toBeVisible();
    novembro.liberar();
    await deixarChegar();

    expect(screen.getByText("Nenhuma compra nesta fatura.")).toBeVisible();
    expect(endereco()).toBe("/cartoes/card-Nubank?mes=2026-10");
    act(() => window.history.back());
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("novembro de 2026"));
  });

  test("o mês padrão é o do fuso da pessoa", async () => {
    fixarHoje("2026-12-31T20:00:00Z");
    backend
      .quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" }))
      .quando(rota("2027-01"), json(200, extrato("Nubank", [], { billingMonth: "2027-01-01", dueDate: "2027-01-10" })));
    abrirPainel("/cartoes/card-Nubank");

    expect(await regiao("Fatura do mês")).toHaveTextContent("10/01/2027");
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("cartão que não é da pessoa mostra a mensagem e o caminho de volta", async () => {
    backend.quando(rota("2026-12", "outro"), erro(404, "CREDIT_CARD_NOT_FOUND", "Cartão não encontrado."));
    abrirPainel("/cartoes/outro");

    expect(await screen.findByRole("alert")).toHaveTextContent("Cartão não encontrado.");
    expect(screen.getByRole("link", { name: "Voltar para cartões" })).toHaveAttribute("href", "/cartoes");
  });

  test("identificador estranho no endereço não escapa da rota da fatura", async () => {
    backend.quando(rota("2026-12", "..%2F..%2Fme"), erro(400, "INVALID_REQUEST", "Requisição inválida."));
    abrirPainel("/cartoes/..%2F..%2Fme");

    expect(await screen.findByRole("alert")).toHaveTextContent("Requisição inválida.");
    expect(backend.para("GET /api/me")).toHaveLength(1);
  });

  test("401 leva ao login", async () => {
    backend.quando(rota("2026-12"), semSessao);
    abrirPainel("/cartoes/card-Nubank");

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });
});
