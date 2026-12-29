import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, arquivaveis, eco, json, semRede } from "./support/backend";
import { cartoes, categorias, categoriasDeRenda, gastoFixo, rendaFixa, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, botao, fixarHoje, itemDe, pessoa, semDialogo } from "./support/tela";

const GASTOS = "GET /api/recurring-expenses";
const RENDAS = "GET /api/recurring-incomes";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  backend
    .quando("GET /api/me", json(200, usuario))
    .quando("GET /api/expense-categories", arquivaveis(categorias))
    .quando("GET /api/income-categories", arquivaveis(categoriasDeRenda))
    .quando("GET /api/credit-cards", arquivaveis(cartoes))
    .quando(GASTOS, json(200, [gastoFixo("Aluguel"), gastoFixo("Streaming", { creditCardId: "card-Nubank", creditCardName: "Nubank", endsOn: "2027-12-31", active: false, amount: 39.9 })]))
    .quando(RENDAS, json(200, [rendaFixa("Salário mensal"), rendaFixa("Bolsa", { active: false })]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

describe("listas", () => {
  test("mostram dia, cartão, fim, pausa e valor", async () => {
    abrirPainel("/recorrentes");

    const aluguel = await itemDe("Gastos fixos", "Aluguel");
    expect(aluguel).toHaveTextContent("Mercado");
    expect(aluguel).toHaveTextContent("Todo dia 5");
    expect(aluguel).toHaveTextContent("R$ 1.500,00");
    expect(aluguel).not.toHaveTextContent(/Pausad|Até|null/);
    const streaming = await itemDe("Gastos fixos", "Streaming");
    expect(streaming).toHaveTextContent("Nubank");
    expect(streaming).toHaveTextContent("Até 31/12/2027");
    expect(streaming).toHaveTextContent("Pausado");
    expect(await itemDe("Rendas fixas", "Bolsa")).toHaveTextContent("Pausada");
    expect(await itemDe("Rendas fixas", "Salário mensal")).not.toHaveTextContent("Pausada");
    expect(screen.getByRole("heading", { level: 1, name: "Recorrentes" })).toBeVisible();
    expect(document.title).toBe("Recorrentes · Penny");
  });

  test("a falha de uma não derruba a outra", async () => {
    backend.quando(RENDAS, semRede(), json(200, [rendaFixa("Salário mensal")]));
    const eu = pessoa();
    abrirPainel("/recorrentes");

    expect(await itemDe("Gastos fixos", "Aluguel")).toBeVisible();
    expect(await screen.findByRole("alert")).toBeVisible();
    await eu.click(botao("Tentar de novo"));
    expect(await itemDe("Rendas fixas", "Salário mensal")).toBeVisible();
    expect(backend.para(GASTOS)).toHaveLength(1);
  });

  test("vazias, explicam", async () => {
    backend.quando(GASTOS, json(200, [])).quando(RENDAS, json(200, []));
    abrirPainel("/recorrentes");

    expect(await screen.findByText("Nenhum gasto fixo.")).toBeVisible();
    expect(await screen.findByText("Nenhuma renda fixa.")).toBeVisible();
  });
});

describe("gasto fixo", () => {
  test("cria com todos os campos", async () => {
    fixarHoje("2026-12-31T20:00:00Z");
    backend.quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" })).quando("POST /api/recurring-expenses", eco(201, gastoFixo("Internet")));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Novo gasto fixo", "Novo gasto fixo");
    expect(d.campo("Começa em")).toHaveValue("2027-01-01");
    expect(d.campo("Dia do mês")).toHaveAttribute("inputmode", "numeric");
    expect(d.campo("Termina em")).toHaveValue("");
    expect(d.campo("Lançar todo mês")).toBeChecked();
    expect(d.dialogo).toHaveTextContent("Em meses mais curtos, vale o último dia.");
    expect(d.dialogo).not.toHaveTextContent("A mudança vale para os próximos lançamentos.");
    expect(d.opcoes("Categoria")).toEqual(["Escolha uma categoria", "Mercado", "Outros", "Transporte"]);
    expect(d.opcoes("Cartão")).toEqual(["Sem cartão", "Inter", "Nubank"]);
    expect(d.campo("Categoria")).toHaveValue("");
    expect(d.campo("Cartão")).toHaveValue("");
    await d.preencher("Descrição", " Internet ");
    await d.preencher("Valor", "99,90");
    await d.preencher("Dia do mês", "31");
    await d.escolher("Categoria", "Outros");
    await d.escolher("Cartão", "Inter");
    d.data("Começa em", "2027-01-01");
    d.data("Termina em", "2027-01-01");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/recurring-expenses").map((c) => c.corpo)).toEqual([
      {
        categoryId: "cat-Outros",
        creditCardId: "card-Inter",
        description: "Internet",
        amount: 99.9,
        dayOfMonth: 31,
        startsOn: "2027-01-01",
        endsOn: "2027-01-01",
        active: true,
      },
    ]);
  });

  test("pausar, tirar o cartão e o fim manda os valores certos", async () => {
    const rota = "PUT /api/recurring-expenses/gf-Streaming";
    backend
      .quando(GASTOS, json(200, [gastoFixo("Streaming", { creditCardId: "card-Nubank", creditCardName: "Nubank", endsOn: "2027-12-31" })]))
      .quando(rota, eco(200));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Editar Streaming", "Editar gasto fixo");
    expect(d.dialogo).toHaveTextContent("A mudança vale para os próximos lançamentos.");
    await eu.click(d.campo("Lançar todo mês"));
    await d.escolher("Cartão", "Sem cartão");
    d.data("Termina em", "");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para(rota)[0]?.corpo).toMatchObject({ active: false, creditCardId: null, endsOn: null });
  });

  test("sem cartão manda null, e sem categoria não vai ao backend", async () => {
    backend.quando("POST /api/recurring-expenses", eco(201));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Novo gasto fixo", "Novo gasto fixo");
    await d.preencher("Descrição", "Internet");
    await d.preencher("Valor", "99,90");
    await d.preencher("Dia do mês", "10");
    await d.apertar("Salvar");
    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(/^Escolha uma categoria\.$/);
    expect(d.campo("Categoria")).toHaveFocus();
    expect(backend.para("POST /api/recurring-expenses")).toHaveLength(0);

    await d.escolher("Categoria", "Mercado");
    await d.apertar("Salvar");
    await semDialogo();
    expect(backend.para("POST /api/recurring-expenses")[0]?.corpo).toMatchObject({ categoryId: "cat-Mercado", creditCardId: null });
  });

  test("categoria e cartão criados com a tela aberta continuam no gasto fixo", async () => {
    const novo = gastoFixo("Curso", { categoryId: "cat-nova", categoryName: "Estudos", creditCardId: "card-novo", creditCardName: "C6" });
    backend.quando(GASTOS, json(200, [novo])).quando("PUT /api/recurring-expenses/gf-Curso", eco(200, novo));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Editar Curso", "Editar gasto fixo");
    expect(d.opcoes("Categoria")).toContain("Estudos");
    expect(d.opcoes("Cartão")).toContain("C6");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/recurring-expenses/gf-Curso")[0]?.corpo).toMatchObject({ categoryId: "cat-nova", creditCardId: "card-novo" });
  });

  test("mantém categoria e cartão removidos", async () => {
    const antigo = gastoFixo("Curso", { categoryId: "cat-Lazer", categoryName: "Lazer", creditCardId: "card-Antigo", creditCardName: "Antigo" });
    backend.quando(GASTOS, json(200, [antigo])).quando("PUT /api/recurring-expenses/gf-Curso", json(200, antigo));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Editar Curso", "Editar gasto fixo");
    expect(d.opcoes("Categoria")).toContain("Lazer (removida)");
    expect(d.opcoes("Cartão")).toContain("Antigo (removido)");
    expect(d.opcoes("Categoria")).not.toContain("Pets (removida)");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/recurring-expenses/gf-Curso")[0]?.corpo).toMatchObject({ categoryId: "cat-Lazer", creditCardId: "card-Antigo" });
  });

  test("excluir avisa que os lançamentos ficam", async () => {
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Excluir Aluguel", "Excluir gasto fixo?");
    expect(d.dialogo).toHaveTextContent("Aluguel");
    expect(d.dialogo).toHaveTextContent("Os lançamentos já feitos continuam.");
  });
});

describe("renda fixa", () => {
  test("não tem cartão e usa as categorias de renda", async () => {
    backend.quando("POST /api/recurring-incomes", json(201, rendaFixa("Sala")));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Nova renda fixa", "Nova renda fixa");
    expect(within(d.dialogo).queryByLabelText("Cartão")).not.toBeInTheDocument();
    expect(d.opcoes("Categoria")).toEqual(["Escolha uma categoria", "Freelance", "Salário"]);
    await d.preencher("Descrição", "Sala");
    await d.preencher("Valor", "800");
    await d.preencher("Dia do mês", "1");
    await d.escolher("Categoria", "Freelance");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/recurring-incomes").map((c) => c.corpo)).toEqual([
      { categoryId: "cr-Freelance", description: "Sala", amount: 800, dayOfMonth: 1, startsOn: "2026-12-15", endsOn: null, active: true },
    ]);
  });

  test("sem escolher a categoria, havendo ativas, pede para escolher", async () => {
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Nova renda fixa", "Nova renda fixa");
    await d.preencher("Descrição", "Sala");
    await d.preencher("Valor", "800");
    await d.preencher("Dia do mês", "1");
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(/^Escolha uma categoria\.$/);
    expect(backend.para("POST /api/recurring-incomes")).toHaveLength(0);
  });

  test("mantém a categoria removida, a pausa e o fim", async () => {
    const antiga = rendaFixa("Sala", { categoryId: "cr-Aluguel recebido", categoryName: "Aluguel recebido", active: false, endsOn: "2027-06-30" });
    backend.quando(RENDAS, json(200, [antiga])).quando("PUT /api/recurring-incomes/rf-Sala", eco(200, antiga));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Editar Sala", "Editar renda fixa");
    expect(d.opcoes("Categoria")).toContain("Aluguel recebido (removida)");
    expect(d.campo("Lançar todo mês")).not.toBeChecked();
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/recurring-incomes/rf-Sala")[0]?.corpo).toMatchObject({ categoryId: "cr-Aluguel recebido", active: false, endsOn: "2027-06-30" });
  });

  test("sem nenhuma categoria de renda, explica o que fazer", async () => {
    backend.quando("GET /api/income-categories", json(200, []));
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, "Nova renda fixa", "Nova renda fixa");
    await d.preencher("Descrição", "Sala");
    await d.preencher("Valor", "800");
    await d.preencher("Dia do mês", "1");
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Crie uma categoria de renda em Categorias primeiro.");
  });
});

describe.each([
  ["gasto fixo", "Editar Aluguel", "Editar gasto fixo"],
  ["renda fixa", "Editar Salário mensal", "Editar renda fixa"],
])("validação de %s", (_nome, botaoEditar, titulo) => {
  test.each([
    ["Descrição", "", "Digite uma descrição."],
    ["Valor", "0", "Digite um valor como 45,90."],
    ["Valor", "10.000.000.000", "Esse valor é alto demais."],
    ["Dia do mês", "32", "Digite um dia de 1 a 31."],
    ["Dia do mês", "", "Digite um dia de 1 a 31."],
  ])("%s = %j não vai ao backend", async (campo, valor, mensagem) => {
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, botaoEditar, titulo);
    await d.preencher(campo, valor);
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(d.campo(campo)).toBeInvalid();
    expect(d.campo(campo)).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });

  test.each([
    ["começo vazio", "", "", "Começa em", "Escolha uma data."],
    ["fim antes do começo", "2027-02-01", "2027-01-31", "Termina em", "A data de fim não pode ser anterior à de início."],
  ])("%s não vai ao backend", async (_caso, inicio, fim, campo, mensagem) => {
    const eu = pessoa();
    abrirPainel("/recorrentes");
    const d = await abrirDialogo(eu, botaoEditar, titulo);
    d.data("Começa em", inicio);
    d.data("Termina em", fim);
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(d.campo(campo)).toBeInvalid();
    expect(d.campo(campo)).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });
});

test("a faixa do mês acende só os dias dos itens ativos", async () => {
  backend.quando(GASTOS, json(200, [gastoFixo("Aluguel", { dayOfMonth: 5 }), gastoFixo("Internet", { dayOfMonth: 17 }), gastoFixo("Streaming", { dayOfMonth: 20, active: false })]));
  abrirPainel("/recorrentes");

  await itemDe("Gastos fixos", "Aluguel");
  const lista = screen.getByRole("region", { name: "Lista de gastos fixos" });
  const dias = [...lista.querySelectorAll("[data-day]")];
  expect(dias).toHaveLength(31);
  expect(dias.filter((dia) => dia.getAttribute("data-on") === "true").map((dia) => dia.getAttribute("data-day"))).toEqual(["5", "17"]);
});
