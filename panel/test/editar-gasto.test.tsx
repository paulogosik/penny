import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Expense } from "../src/api/types";
import { BackendFalso, erro, json, pendente, semRede, vazio } from "./support/backend";
import { gasto, pagina } from "./support/dados";
import { abrirPainel, apertarEsc, botao, campoTelefone, deixarChegar, fixarHoje, linhaDe, linhasDeGastos, parametro, pessoa, prepararGastos, regiaoGastos, semSessao } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  prepararGastos(backend);
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const LISTA = "GET /api/expenses";
const feira = gasto("Feira", { amount: 1234.56, creditCardId: "card-Nubank", creditCardName: "Nubank", billingMonth: "2026-12-01" });
const SALVAR = "PUT /api/expenses/gasto-Feira";
const EXCLUIR = "DELETE /api/expenses/gasto-Feira";
const parcela = gasto("Tênis", {
  creditCardId: "card-Nubank",
  creditCardName: "Nubank",
  billingMonth: "2027-01-01",
  installment: { planId: "plano-1", number: 2, count: 6, totalAmount: 600 },
});

const status = () => screen.findByRole("status");
const semDialogo = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

async function abrirEdicao(item: Expense = feira, endereco = "/gastos") {
  backend.quando(LISTA, json(200, pagina([item])));
  const eu = pessoa();
  abrirPainel(endereco);
  await eu.click(within(await linhaDe(item.description)).getByRole("button", { name: `Editar ${item.description}` }));
  const dialogo = await screen.findByRole("dialog", { name: "Editar gasto" });
  const campo = (nome: string) => within(dialogo).getByLabelText<HTMLInputElement>(nome);
  const salvar = () => eu.click(within(dialogo).getByRole("button", { name: "Salvar" }));
  const preencher = async (nome: string, valor: string) => {
    await eu.clear(campo(nome));
    if (valor) {
      await eu.type(campo(nome), valor);
    }
  };
  return { eu, dialogo, campo, salvar, preencher };
}

describe("editar", () => {
  test("abre com os dados do gasto", async () => {
    const { dialogo, campo } = await abrirEdicao();

    expect(within(dialogo).queryByLabelText("Parcelas")).not.toBeInTheDocument();
    expect(campo("Descrição")).toHaveValue("Feira");
    expect(campo("Descrição")).toHaveAttribute("maxlength", "200");
    expect(campo("Valor")).toHaveValue("1.234,56");
    expect(campo("Valor")).toHaveAttribute("inputmode", "decimal");
    expect(campo("Data")).toHaveValue("2026-12-10");
    expect(campo("Categoria")).toHaveValue("cat-Mercado");
    expect(campo("Cartão")).toHaveValue("card-Nubank");
  });

  test("oferece só categorias e cartões ativos", async () => {
    const { campo } = await abrirEdicao();
    const opcoes = (nome: string) => within(campo(nome)).getAllByRole("option").map((o) => o.textContent);

    expect(opcoes("Categoria")).toEqual(["Mercado", "Outros", "Transporte"]);
    expect(opcoes("Cartão")).toEqual(["Sem cartão", "Inter", "Nubank"]);
  });

  test("mantém a categoria e o cartão removidos do próprio gasto", async () => {
    const antigo = gasto("Cinema", { categoryId: "cat-Lazer", categoryName: "Lazer", creditCardId: "card-Antigo", creditCardName: "Antigo", billingMonth: "2026-12-01" });
    const { campo, salvar } = await abrirEdicao(antigo);
    const opcoes = (nome: string) => within(campo(nome)).getAllByRole("option").map((o) => o.textContent);

    expect(campo("Categoria")).toHaveValue("cat-Lazer");
    expect(opcoes("Categoria")).toContain("Lazer (removida)");
    expect(opcoes("Categoria")).not.toContain("Pets (removida)");
    expect(campo("Cartão")).toHaveValue("card-Antigo");
    expect(opcoes("Cartão")).toContain("Antigo (removido)");
    expect(opcoes("Cartão")).not.toContain("Velho (removido)");

    backend.quando("PUT /api/expenses/gasto-Cinema", json(200, antigo));
    await salvar();
    await semDialogo();
    expect(backend.para("PUT /api/expenses/gasto-Cinema")[0]?.corpo).toMatchObject({ categoryId: "cat-Lazer", creditCardId: "card-Antigo" });
  });

  test("salva os campos alterados, recarrega com os mesmos filtros e avisa", async () => {
    const { eu, campo, salvar, preencher } = await abrirEdicao(feira, "/gastos?mes=2026-12&categoria=cat-Mercado");
    const novo = { ...feira, description: "Padaria", amount: 45.9 };
    backend.quando(SALVAR, json(200, novo)).quando(LISTA, json(200, pagina([novo])));

    await preencher("Descrição", "  Padaria ");
    await preencher("Valor", "45,9");
    fireEvent.change(campo("Data"), { target: { value: "2026-12-11" } });
    await eu.selectOptions(campo("Categoria"), "Transporte");
    await eu.selectOptions(campo("Cartão"), "Inter");
    await salvar();

    await semDialogo();
    expect(backend.para(SALVAR).map((c) => c.corpo)).toEqual([
      { categoryId: "cat-Transporte", amount: 45.9, description: "Padaria", occurredOn: "2026-12-11", creditCardId: "card-Inter" },
    ]);
    expect(await linhaDe("Padaria")).toBeVisible();
    expect(await status()).toHaveTextContent(/^Gasto atualizado\.$/);
    const pedidos = backend.para(LISTA).map((c) => c.url);
    expect(pedidos).toHaveLength(2);
    expect(pedidos[1]).toBe(pedidos[0]);
  });

  test("tirar o cartão manda null", async () => {
    const { eu, campo, salvar } = await abrirEdicao();
    backend.quando(SALVAR, json(200, feira));

    await eu.selectOptions(campo("Cartão"), "Sem cartão");
    await salvar();

    await semDialogo();
    expect(backend.para(SALVAR)[0]?.corpo).toEqual({ categoryId: "cat-Mercado", amount: 1234.56, description: "Feira", occurredOn: "2026-12-10", creditCardId: null });
  });

  test("editar em outro mês sem mudar a data não fala em mudança de mês", async () => {
    const outubro = gasto("Feira", { occurredOn: "2026-10-01" });
    const { salvar } = await abrirEdicao(outubro, "/gastos?mes=2026-10");
    backend.quando(SALVAR, json(200, outubro));

    await salvar();

    await semDialogo();
    expect(await status()).toHaveTextContent(/^Gasto atualizado\.$/);
  });

  test("mudar para outro mês diz para onde o gasto foi", async () => {
    const { campo, salvar } = await abrirEdicao();
    backend.quando(SALVAR, json(200, { ...feira, occurredOn: "2026-11-30" })).quando(LISTA, json(200, pagina([])));

    fireEvent.change(campo("Data"), { target: { value: "2026-11-30" } });
    await salvar();

    expect(await screen.findByText("Gasto atualizado. Agora ele aparece em novembro de 2026.")).toBeVisible();
  });

  test.each([
    ["Descrição", "", "Digite uma descrição."],
    ["Descrição", "   ", "Digite uma descrição."],
    ["Valor", "", "Digite um valor como 45,90."],
    ["Valor", "abc", "Digite um valor como 45,90."],
    ["Valor", "0", "Digite um valor como 45,90."],
    ["Valor", "-5", "Digite um valor como 45,90."],
    ["Valor", "10,999", "Digite um valor como 45,90."],
    ["Valor", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j não vai ao backend", async (nome, valor, mensagem) => {
    const { dialogo, campo, salvar, preencher } = await abrirEdicao();

    await preencher(nome, valor);
    await salvar();

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(campo(nome)).toBeInvalid();
    expect(backend.para(SALVAR)).toHaveLength(0);
  });

  test("data vazia não vai ao backend", async () => {
    const { dialogo, campo, salvar } = await abrirEdicao();

    fireEvent.change(campo("Data"), { target: { value: "" } });
    await salvar();

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Escolha uma data.");
    expect(backend.para(SALVAR)).toHaveLength(0);
  });

  test.each([
    ["regra do backend", erro(422, "CATEGORY_ARCHIVED", "Essa categoria foi removida."), "Essa categoria foi removida."],
    ["gasto que não existe mais", erro(404, "EXPENSE_NOT_FOUND", "Gasto não encontrado."), "Gasto não encontrado."],
    ["sem rede", semRede(), "Não consegui falar com o servidor."],
  ])("%s: continua aberto com o que foi digitado, e fechar recarrega a lista", async (_caso, falha, mensagem) => {
    const { eu, dialogo, campo, salvar, preencher } = await abrirEdicao();
    backend.quando(SALVAR, falha);
    await preencher("Descrição", "Padaria");
    await salvar();

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(campo("Descrição")).toHaveValue("Padaria");
    expect(within(dialogo).getByRole("button", { name: "Salvar" })).toBeEnabled();
    expect(backend.para(LISTA)).toHaveLength(1);

    await eu.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    await semDialogo();
    await waitFor(() => expect(backend.para(LISTA)).toHaveLength(2));
    expect(screen.queryByText("Gasto atualizado.")).not.toBeInTheDocument();
  });

  test("depois de uma falha dá para salvar de novo", async () => {
    const { dialogo, salvar } = await abrirEdicao();
    backend.quando(SALVAR, semRede(), json(200, feira));
    await salvar();
    await within(dialogo).findByRole("alert");

    await salvar();

    await semDialogo();
    expect(await status()).toHaveTextContent("Gasto atualizado.");
  });

  test("durante o salvamento não dá para salvar de novo nem fechar", async () => {
    const espera = pendente(json(200, feira));
    const { eu, dialogo, campo, salvar } = await abrirEdicao();
    backend.quando(SALVAR, espera.resposta);
    await salvar();

    expect(within(dialogo).getByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    apertarEsc(dialogo);
    await eu.type(campo("Descrição"), "{Enter}");
    expect(screen.getByRole("dialog", { name: "Editar gasto" })).toBeVisible();
    espera.liberar();

    await semDialogo();
    expect(backend.para(SALVAR)).toHaveLength(1);
  });

  test.each(["Cancelar", "Esc"])("%s fecha sem chamar nada", async (jeito) => {
    const { eu, dialogo, preencher } = await abrirEdicao();
    await preencher("Descrição", "Outra coisa");

    if (jeito === "Esc") {
      apertarEsc(dialogo);
    } else {
      await eu.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    }

    await semDialogo();
    await deixarChegar();
    expect(backend.para(SALVAR)).toHaveLength(0);
    expect(backend.para(LISTA)).toHaveLength(1);
    expect(await linhaDe("Feira")).toBeVisible();
  });

  test("abrir outro gasto não traz os valores do anterior", async () => {
    const uber = gasto("Uber", { amount: 23.5 });
    backend.quando(LISTA, json(200, pagina([feira, uber]))).quando("PUT /api/expenses/gasto-Uber", json(200, uber));
    const eu = pessoa();
    abrirPainel("/gastos");
    await eu.click(within(await linhaDe("Feira")).getByRole("button", { name: "Editar Feira" }));
    await eu.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    await semDialogo();

    await eu.click(within(await linhaDe("Uber")).getByRole("button", { name: "Editar Uber" }));

    const dialogo = await screen.findByRole("dialog", { name: "Editar gasto" });
    expect(within(dialogo).getByLabelText("Descrição")).toHaveValue("Uber");
    expect(within(dialogo).getByLabelText("Valor")).toHaveValue("23,50");
    expect(within(dialogo).getByLabelText("Cartão")).toHaveValue("");
    await eu.click(within(dialogo).getByRole("button", { name: "Salvar" }));
    await semDialogo();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET").map((c) => `${c.metodo} ${c.caminho}`)).toEqual(["PUT /api/expenses/gasto-Uber"]);
    expect(backend.para("PUT /api/expenses/gasto-Uber")[0]?.corpo).toMatchObject({ description: "Uber", amount: 23.5, creditCardId: null });
  });

  test("categoria e cartão que não estavam nas opções carregadas continuam no gasto", async () => {
    const novo = gasto("Livro", { categoryId: "cat-nova", categoryName: "Estudos", creditCardId: "card-novo", creditCardName: "C6", billingMonth: "2027-01-01" });
    const { campo, salvar } = await abrirEdicao(novo);
    const selecionada = (nome: string) => within(campo(nome)).getByRole<HTMLOptionElement>("option", { selected: true }).textContent;
    expect(selecionada("Categoria")).toBe("Estudos");
    expect(selecionada("Cartão")).toBe("C6");
    backend.quando("PUT /api/expenses/gasto-Livro", json(200, novo));

    await salvar();

    await semDialogo();
    expect(backend.para("PUT /api/expenses/gasto-Livro")[0]?.corpo).toMatchObject({ categoryId: "cat-nova", creditCardId: "card-novo" });
  });

  test("o diálogo prende a página atrás e devolve o foco ao fechar", async () => {
    const abrir = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const { eu, dialogo } = await abrirEdicao();
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(dialogo).toContainElement(document.activeElement as HTMLElement);

    await eu.click(within(dialogo).getByRole("button", { name: "Cancelar" }));

    await semDialogo();
    expect(botao("Editar Feira")).toHaveFocus();
  });

  test("sessão vencida ao salvar leva ao login", async () => {
    const { salvar } = await abrirEdicao();
    backend.quando(SALVAR, semSessao);

    await salvar();

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test.each([
    ["trocar de mês", (eu: ReturnType<typeof pessoa>) => eu.click(botao("Mês anterior"))],
    ["filtrar", (eu: ReturnType<typeof pessoa>) => eu.selectOptions(screen.getByRole("combobox", { name: "Categoria" }), "Mercado")],
    ["trocar de página", (eu: ReturnType<typeof pessoa>) => eu.click(botao("Próxima página"))],
    ["abrir outro diálogo", (eu: ReturnType<typeof pessoa>) => eu.click(botao("Excluir Feira"))],
  ])("a mensagem some ao %s", async (_caso, agir) => {
    const { eu, salvar } = await abrirEdicao();
    backend.quando(SALVAR, json(200, feira)).quando(LISTA, json(200, pagina([feira], { totalPages: 2, totalElements: 21 })));
    await salvar();
    expect(await screen.findByText("Gasto atualizado.")).toBeVisible();
    await waitFor(() => expect(botao("Próxima página")).toBeEnabled());

    await agir(eu);

    expect(screen.queryByText("Gasto atualizado.")).not.toBeInTheDocument();
  });
});

describe("excluir", () => {
  async function abrirExclusao(item: Expense, titulo: string, endereco = "/gastos") {
    backend.quando(LISTA, json(200, pagina([item])));
    const eu = pessoa();
    abrirPainel(endereco);
    await eu.click(within(await linhaDe(item.description)).getByRole("button", { name: `Excluir ${item.description}` }));
    const dialogo = await screen.findByRole("dialog", { name: titulo });
    return { eu, dialogo, confirmar: () => eu.click(within(dialogo).getByRole("button", { name: "Excluir" })) };
  }

  test("pede confirmação mostrando o gasto, exclui, recarrega e avisa", async () => {
    const { dialogo, confirmar } = await abrirExclusao(feira, "Excluir gasto?");
    expect(dialogo).toHaveTextContent("Feira");
    expect(dialogo).toHaveTextContent("R$ 1.234,56");
    expect(dialogo).toHaveTextContent("10/12/2026");
    expect(backend.para(EXCLUIR)).toHaveLength(0);
    backend.quando(EXCLUIR, vazio()).quando(LISTA, json(200, pagina([])));

    await confirmar();

    await semDialogo();
    expect(await screen.findByText("Nenhum gasto neste mês.")).toBeVisible();
    const aviso = await screen.findByText("Gasto excluído.");
    expect(aviso).toHaveAttribute("role", "status");
    expect(aviso).toHaveFocus();
    expect(backend.para(EXCLUIR)).toHaveLength(1);
  });

  test("parcela não pode ser editada, e excluir remove o parcelamento inteiro", async () => {
    const { dialogo, confirmar } = await abrirExclusao(parcela, "Excluir parcelamento?");
    expect(screen.queryByRole("button", { name: "Editar Tênis", hidden: true })).not.toBeInTheDocument();
    expect(dialogo).toHaveTextContent("As 6 parcelas de Tênis, no total de R$ 600,00, serão excluídas, inclusive as de outros meses.");
    backend.quando("DELETE /api/installment-plans/plano-1", vazio()).quando(LISTA, json(200, pagina([])));

    await confirmar();

    expect(await screen.findByText("Parcelamento excluído.")).toBeVisible();
    expect(await screen.findByText("Nenhum gasto neste mês.")).toBeVisible();
    expect(backend.para(LISTA)).toHaveLength(2);
    expect(backend.para("DELETE /api/installment-plans/plano-1")).toHaveLength(1);
    expect(backend.chamadas.filter((c) => c.metodo === "DELETE")).toHaveLength(1);
  });

  test("excluir o último item da página leva à página anterior", async () => {
    backend.quando(LISTA, json(200, pagina([feira], { page: 1, totalPages: 2, totalElements: 21 })));
    const eu = pessoa();
    abrirPainel("/gastos?pagina=2");
    await eu.click(within(await linhaDe("Feira")).getByRole("button", { name: "Excluir Feira" }));
    backend
      .quando(EXCLUIR, vazio())
      .quando(LISTA, json(200, pagina([], { page: 1, totalPages: 1, totalElements: 20 })), json(200, pagina([gasto("Uber")], { totalElements: 20 })));

    await eu.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Excluir" }));

    await waitFor(async () => expect(await linhaDe("Uber")).toBeVisible());
    expect(parametro("pagina")).toBeNull();
    expect(screen.getByText("Gasto excluído.")).toBeVisible();
    expect(backend.para(LISTA).at(-1)?.parametros.get("page")).toBe("0");
  });

  test.each([
    ["gasto", feira, "Excluir gasto?", EXCLUIR, erro(404, "EXPENSE_NOT_FOUND", "Gasto não encontrado."), "Gasto excluído."],
    ["parcelamento", parcela, "Excluir parcelamento?", "DELETE /api/installment-plans/plano-1", erro(404, "INSTALLMENT_PLAN_NOT_FOUND", "Parcelamento não encontrado."), "Parcelamento excluído."],
  ])("%s já excluído em outra aba conta como sucesso", async (_caso, alvo, titulo, rota, resposta, mensagem) => {
    const { confirmar } = await abrirExclusao(alvo, titulo);
    backend.quando(rota, resposta).quando(LISTA, json(200, pagina([])));

    await confirmar();

    expect(await screen.findByText(mensagem)).toBeVisible();
    expect(await screen.findByText("Nenhum gasto neste mês.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("com vários gastos, exclui só o escolhido", async () => {
    backend.quando(LISTA, json(200, pagina([feira, gasto("Uber"), gasto("Cinema")]))).quando("DELETE /api/expenses/gasto-Uber", vazio());
    const eu = pessoa();
    abrirPainel("/gastos");
    await eu.click(within(await linhaDe("Feira")).getByRole("button", { name: "Excluir Feira" }));
    await eu.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    await semDialogo();

    await eu.click(within(await linhaDe("Uber")).getByRole("button", { name: "Excluir Uber" }));
    const dialogo = await screen.findByRole("dialog", { name: "Excluir gasto?" });
    expect(dialogo).toHaveTextContent("Uber");
    await eu.click(within(dialogo).getByRole("button", { name: "Excluir" }));

    await semDialogo();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET").map((c) => `${c.metodo} ${c.caminho}`)).toEqual(["DELETE /api/expenses/gasto-Uber"]);
  });

  test("falha mantém o diálogo aberto e fechar recarrega a lista", async () => {
    const { eu, dialogo, confirmar } = await abrirExclusao(feira, "Excluir gasto?");
    backend.quando(EXCLUIR, semRede());
    await confirmar();

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    expect(within(dialogo).getByRole("button", { name: "Excluir" })).toBeEnabled();
    await eu.click(within(dialogo).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(backend.para(LISTA)).toHaveLength(2));
    expect(screen.queryByText("Gasto excluído.")).not.toBeInTheDocument();
  });

  test("durante a exclusão não dá para repetir nem fechar", async () => {
    const espera = pendente(vazio());
    const { dialogo, confirmar } = await abrirExclusao(feira, "Excluir gasto?");
    backend.quando(EXCLUIR, espera.resposta);
    await confirmar();

    expect(within(dialogo).getByRole("button", { name: "Excluindo…" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    apertarEsc(dialogo);
    expect(screen.getByRole("dialog", { name: "Excluir gasto?" })).toBeVisible();
    espera.liberar();

    await semDialogo();
    expect(backend.para(EXCLUIR)).toHaveLength(1);
  });

  test("cancelar não exclui nada", async () => {
    const { eu, dialogo } = await abrirExclusao(feira, "Excluir gasto?");

    await eu.click(within(dialogo).getByRole("button", { name: "Cancelar" }));

    await semDialogo();
    await deixarChegar();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
    expect(backend.para(LISTA)).toHaveLength(1);
    expect(await linhasDeGastos()).toHaveLength(1);
    expect(await regiaoGastos()).toBeVisible();
  });

  test.each([
    ["gasto", feira, "Excluir gasto?", EXCLUIR],
    ["parcelamento", parcela, "Excluir parcelamento?", "DELETE /api/installment-plans/plano-1"],
  ])("sessão vencida ao excluir %s leva ao login", async (_caso, alvo, titulo, rota) => {
    const { confirmar } = await abrirExclusao(alvo, titulo);
    backend.quando(rota, semSessao);

    await confirmar();

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });
});
