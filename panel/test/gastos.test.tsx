import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, erro, json, nunca, pendente, semRede } from "./support/backend";
import { cartoes, categorias, dezembro, gasto, pagina, usuario } from "./support/dados";
import { abrirPainel, botao, campoTelefone, deixarChegar, endereco, fixarHoje, linhaDe, linhasDeGastos, parametro, pessoa, prepararGastos, regiaoDados, regiaoGastos } from "./support/tela";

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
const lista = (...nomes: string[]) => json(200, pagina(nomes.map((nome) => gasto(nome))));
const pedidos = () => backend.para(LISTA).map((c) => Object.fromEntries(c.parametros));
const ultimo = () => pedidos().at(-1);
const titulo = () => screen.getByRole("heading", { level: 1 });
const filtroCategoria = () => screen.findByRole("combobox", { name: "Categoria" });
const filtroCartao = () => screen.findByRole("combobox", { name: "Cartão" });
const opcoes = (campo: HTMLElement) => within(campo).getAllByRole("option").map((o) => o.textContent);

describe("mês", () => {
  test("abre no mês atual e pede do primeiro ao último dia", async () => {
    backend.quando(LISTA, lista("Feira"));
    abrirPainel("/gastos");

    await linhaDe("Feira");
    expect(titulo()).toHaveTextContent("dezembro de 2026");
    expect(pedidos()).toEqual([{ from: "2026-12-01", to: "2026-12-31", page: "0", size: "20" }]);
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("o mês atual é o do fuso da pessoa", async () => {
    fixarHoje("2026-12-31T20:00:00Z");
    backend.quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" })).quando(LISTA, lista("Feira"));
    abrirPainel("/gastos");

    await linhaDe("Feira");
    expect(titulo()).toHaveTextContent("janeiro de 2027");
    expect(ultimo()).toMatchObject({ from: "2027-01-01", to: "2027-01-31" });
  });

  test("navega pelos meses, guarda no endereço e volta ao atual", async () => {
    backend.quando(LISTA, lista("Dezembro"), lista("Janeiro"), lista("Fevereiro"), lista("Filtrado"), lista("De volta"));
    const eu = pessoa();
    abrirPainel("/gastos");
    await linhaDe("Dezembro");

    await eu.click(botao("Próximo mês"));
    await linhaDe("Janeiro");
    expect(parametro("mes")).toBe("2027-01");
    await eu.click(botao("Próximo mês"));
    await linhaDe("Fevereiro");
    expect(titulo()).toHaveTextContent("fevereiro de 2027");
    expect(ultimo()).toMatchObject({ from: "2027-02-01", to: "2027-02-28" });

    await eu.selectOptions(await filtroCategoria(), "Mercado");
    await linhaDe("Filtrado");
    await eu.click(botao("Voltar ao mês atual"));
    await linhaDe("De volta");
    expect(titulo()).toHaveTextContent("dezembro de 2026");
    expect(ultimo()).toMatchObject({ from: "2026-12-01", to: "2026-12-31", categoryId: "cat-Mercado" });
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("o botão voltar do navegador desfaz a troca de mês", async () => {
    backend.quando(LISTA, lista("Dezembro"), lista("Novembro"), lista("Dezembro"));
    const eu = pessoa();
    abrirPainel("/gastos");
    await linhaDe("Dezembro");
    await eu.click(botao("Mês anterior"));
    await linhaDe("Novembro");

    act(() => window.history.back());

    expect(await screen.findByRole("heading", { level: 1, name: "dezembro de 2026" })).toBeVisible();
    await waitFor(async () => expect(await linhaDe("Dezembro")).toBeVisible());
  });
});

describe("filtros", () => {
  test("as opções têm as ativas primeiro e as removidas marcadas", async () => {
    backend.quando(LISTA, lista("Feira"));
    abrirPainel("/gastos");

    expect(opcoes(await filtroCategoria())).toEqual(["Todas as categorias", "Mercado", "Outros", "Transporte", "Lazer (removida)", "Pets (removida)"]);
    expect(opcoes(await filtroCartao())).toEqual(["Todos os cartões", "Inter", "Nubank", "Antigo (removido)", "Velho (removido)"]);
    for (const rota of ["GET /api/expense-categories", "GET /api/credit-cards"]) {
      expect(backend.para(rota).map((c) => c.parametros.get("includeArchived"))).toEqual(["true"]);
    }
  });

  test("sem nenhum cartão, não há filtro de cartão", async () => {
    backend.quando(LISTA, lista("Feira")).quando("GET /api/credit-cards", json(200, []));
    abrirPainel("/gastos");

    await linhaDe("Feira");
    expect(screen.queryByRole("combobox", { name: "Cartão" })).not.toBeInTheDocument();
  });

  test("filtrar por categoria e cartão vai ao backend e ao endereço, e trocar de mês mantém", async () => {
    backend.quando(LISTA, lista("Feira"));
    const eu = pessoa();
    abrirPainel("/gastos");
    await linhaDe("Feira");

    await eu.selectOptions(await filtroCategoria(), "Lazer (removida)");
    await waitFor(() => expect(ultimo()).toMatchObject({ categoryId: "cat-Lazer", from: "2026-12-01" }));
    await eu.selectOptions(await filtroCartao(), "Nubank");
    await waitFor(() => expect(ultimo()).toMatchObject({ categoryId: "cat-Lazer", creditCardId: "card-Nubank" }));
    expect(parametro("categoria")).toBe("cat-Lazer");
    expect(parametro("cartao")).toBe("card-Nubank");

    await eu.click(botao("Mês anterior"));
    await waitFor(() => expect(ultimo()).toMatchObject({ from: "2026-11-01", to: "2026-11-30", categoryId: "cat-Lazer", creditCardId: "card-Nubank" }));
    expect(await filtroCategoria()).toHaveValue("cat-Lazer");

    await eu.selectOptions(await filtroCategoria(), "Todas as categorias");
    await waitFor(() => expect(ultimo()).not.toHaveProperty("categoryId"));
    expect(ultimo()).toMatchObject({ creditCardId: "card-Nubank", from: "2026-11-01" });
    expect(parametro("categoria")).toBeNull();
  });

  test("abrir com filtros no endereço já pede filtrado, uma vez só", async () => {
    backend.quando(LISTA, json(200, pagina([gasto("Feira")], { page: 1, totalElements: 21, totalPages: 2 })));
    abrirPainel("/gastos?mes=2026-10&categoria=cat-Mercado&cartao=card-Inter&pagina=2");

    await linhaDe("Feira");
    expect(pedidos()).toEqual([
      { from: "2026-10-01", to: "2026-10-31", categoryId: "cat-Mercado", creditCardId: "card-Inter", page: "1", size: "20" },
    ]);
    expect(await filtroCategoria()).toHaveValue("cat-Mercado");
    expect(await filtroCartao()).toHaveValue("card-Inter");
    expect(titulo()).toHaveTextContent("outubro de 2026");
  });

  test.each([
    "mes=2026-13",
    "mes=abc",
    "mes=2026-12-01",
    "pagina=0",
    "pagina=-1",
    "pagina=abc",
    "pagina=2.5",
    "pagina=2abc",
    "pagina=99999999999",
    "categoria=de-outra-pessoa",
    "cartao=de-outra-pessoa",
    "categoria=",
    "mes=&pagina=",
  ])("endereço com %s é tratado como se não tivesse", async (consulta) => {
    backend.quando(LISTA, lista("Feira"));
    abrirPainel(`/gastos?${consulta}`);

    await linhaDe("Feira");
    expect(pedidos()).toEqual([{ from: "2026-12-01", to: "2026-12-31", page: "0", size: "20" }]);
    expect(titulo()).toHaveTextContent("dezembro de 2026");
    expect(await filtroCategoria()).toHaveValue("");
    expect(await filtroCartao()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });

  test("limpar filtros tira categoria e cartão e mantém o mês", async () => {
    backend.quando(LISTA, json(200, pagina([gasto("Feira")], { page: 1, totalPages: 2, totalElements: 21 })));
    const eu = pessoa();
    abrirPainel("/gastos?mes=2026-10&categoria=cat-Mercado&cartao=card-Inter&pagina=2");
    await linhaDe("Feira");

    await eu.click(botao("Limpar filtros"));

    await waitFor(() => expect(ultimo()).toEqual({ from: "2026-10-01", to: "2026-10-31", page: "0", size: "20" }));
    expect(await filtroCategoria()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
    expect(parametro("mes")).toBe("2026-10");
  });

  test("o botão voltar do navegador desfaz filtro e página", async () => {
    const duas = (nome: string, page = 0) => json(200, pagina([gasto(nome)], { page, totalPages: 2, totalElements: 21 }));
    backend.quando(LISTA, duas("Tudo"), duas("Filtrado"), duas("Segunda", 1), duas("Filtrado de novo"), duas("Tudo de novo"));
    const eu = pessoa();
    abrirPainel("/gastos");
    await linhaDe("Tudo");
    await eu.selectOptions(await filtroCategoria(), "Mercado");
    await linhaDe("Filtrado");
    await eu.click(botao("Próxima página"));
    await linhaDe("Segunda");

    act(() => window.history.back());
    await linhaDe("Filtrado de novo");
    expect(ultimo()).toMatchObject({ page: "0", categoryId: "cat-Mercado" });
    act(() => window.history.back());
    await linhaDe("Tudo de novo");
    expect(ultimo()).not.toHaveProperty("categoryId");
    expect(await filtroCategoria()).toHaveValue("");
  });
});

describe("lista", () => {
  test("cada linha mostra data, descrição, categoria e valor", async () => {
    backend.quando(LISTA, json(200, pagina([gasto("Feira", { amount: 1234.5 })])));
    abrirPainel("/gastos");

    const linha = await linhaDe("Feira");
    expect(linha).toHaveTextContent("10/12/2026");
    expect(linha).toHaveTextContent("Mercado");
    expect(linha).toHaveTextContent("R$ 1.234,50");
    expect(linha).not.toHaveTextContent(/fatura|parcela|gasto fixo|null|undefined/i);
  });

  test("mostra cartão com o mês da fatura, parcela e gasto fixo", async () => {
    backend.quando(
      LISTA,
      json(
        200,
        pagina([
          gasto("Tênis", {
            creditCardId: "card-Nubank",
            creditCardName: "Nubank",
            billingMonth: "2027-01-01",
            installment: { planId: "plano-1", number: 2, count: 6, totalAmount: 600 },
          }),
          gasto("Aluguel", { recurringExpenseId: "fixo-1", source: "recurring" }),
        ]),
      ),
    );
    abrirPainel("/gastos");

    expect(await linhaDe("Tênis")).toHaveTextContent("Nubank, fatura de janeiro de 2027");
    expect(await linhaDe("Tênis")).toHaveTextContent("Parcela 2 de 6");
    expect(await linhaDe("Tênis")).not.toHaveTextContent("Gasto fixo");
    expect(await linhaDe("Aluguel")).toHaveTextContent("Gasto fixo");
    expect(await linhaDe("Aluguel")).not.toHaveTextContent("Parcela");
  });

  test("mantém a ordem recebida e conta os resultados", async () => {
    backend.quando(LISTA, lista("Zebra", "Abacate", "Milho"));
    abrirPainel("/gastos");

    const nomes = (await linhasDeGastos()).map((l) => within(l).getByRole("rowheader").textContent?.match(/^(Zebra|Abacate|Milho)/)?.[0]);
    expect(nomes).toEqual(["Zebra", "Abacate", "Milho"]);
    expect(await regiaoGastos()).toHaveTextContent("3 gastos");
  });

  test("um gasto só fica no singular", async () => {
    backend.quando(LISTA, lista("Feira"));
    abrirPainel("/gastos");

    expect(within(await regiaoGastos()).getByText("1 gasto")).toBeVisible();
  });

  test("HTML na descrição aparece como texto", async () => {
    const texto = '<img src="x" onerror="alert(1)">';
    backend.quando(LISTA, json(200, pagina([gasto(texto, { categoryName: texto, creditCardId: "c", creditCardName: texto, billingMonth: "2026-12-01" })])));
    abrirPainel("/gastos");

    expect(await linhaDe(texto)).toBeVisible();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  test("mês sem gastos dá a dica do bot", async () => {
    backend.quando(LISTA, json(200, pagina([])));
    abrirPainel("/gastos");

    expect(await screen.findByText("Nenhum gasto neste mês.")).toBeVisible();
    expect(await regiaoGastos()).toHaveTextContent(/bot/i);
    expect(screen.queryByRole("table", { name: "Gastos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });

  test.each(["categoria=cat-Mercado", "cartao=card-Inter"])("filtro sem resultado (%s) explica e deixa limpar", async (filtro) => {
    backend.quando(LISTA, json(200, pagina([])), lista("Feira"));
    const eu = pessoa();
    abrirPainel(`/gastos?${filtro}`);

    expect(await screen.findByText("Nenhum gasto com esses filtros.")).toBeVisible();
    expect(screen.queryByText("Nenhum gasto neste mês.")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Limpar filtros" })).toHaveLength(1);

    await eu.click(botao("Limpar filtros"));
    expect(await linhaDe("Feira")).toBeVisible();
  });
});

describe("páginas", () => {
  const paginaDe = (nome: string, page: number, totalPages = 3) => json(200, pagina([gasto(nome)], { page, totalPages, totalElements: 41 }));

  test("com uma página só, não há controles", async () => {
    backend.quando(LISTA, lista("Feira"));
    abrirPainel("/gastos");

    await linhaDe("Feira");
    expect(screen.queryByRole("button", { name: "Próxima página" })).not.toBeInTheDocument();
    expect(await regiaoGastos()).not.toHaveTextContent(/página/i);
  });

  test("avança e volta, com as pontas desabilitadas", async () => {
    backend.quando(LISTA, paginaDe("Um", 0), paginaDe("Dois", 1), paginaDe("Três", 2), paginaDe("Dois", 1));
    const eu = pessoa();
    abrirPainel("/gastos?mes=2026-10");
    await linhaDe("Um");
    expect(await regiaoGastos()).toHaveTextContent("Página 1 de 3");
    expect(await regiaoGastos()).toHaveTextContent("41 gastos");
    expect(botao("Página anterior")).toBeDisabled();

    await eu.click(botao("Próxima página"));
    await waitFor(async () => expect(await linhaDe("Dois")).toBeVisible());
    expect(parametro("pagina")).toBe("2");
    await eu.click(botao("Próxima página"));
    await waitFor(async () => expect(await linhaDe("Três")).toBeVisible());
    expect(botao("Próxima página")).toBeDisabled();
    await eu.click(botao("Página anterior"));
    await waitFor(async () => expect(await linhaDe("Dois")).toBeVisible());
    expect(pedidos().map((p) => [p["page"], p["from"]])).toEqual([
      ["0", "2026-10-01"],
      ["1", "2026-10-01"],
      ["2", "2026-10-01"],
      ["1", "2026-10-01"],
    ]);
  });

  test.each([
    ["mês", async (eu: ReturnType<typeof pessoa>) => eu.click(botao("Mês anterior"))],
    ["categoria", async (eu: ReturnType<typeof pessoa>) => eu.selectOptions(await filtroCategoria(), "Mercado")],
    ["cartão", async (eu: ReturnType<typeof pessoa>) => eu.selectOptions(await filtroCartao(), "Inter")],
  ])("trocar %s volta para a primeira página", async (_caso, trocar) => {
    backend.quando(LISTA, paginaDe("Dois", 1), lista("Outro"));
    const eu = pessoa();
    abrirPainel("/gastos?pagina=2");
    await linhaDe("Dois");

    await trocar(eu);

    await waitFor(async () => expect(await linhaDe("Outro")).toBeVisible());
    expect(ultimo()).toMatchObject({ page: "0" });
    expect(parametro("pagina")).toBeNull();
    expect(pedidos()).toHaveLength(2);
  });

  test("página além da última vai para a última que existe, sem dizer que está vazio", async () => {
    const ultimaPagina = pendente(paginaDe("Último", 2));
    backend.quando(LISTA, json(200, pagina([], { page: 8, totalPages: 3, totalElements: 41 })), ultimaPagina.resposta);
    abrirPainel("/gastos?pagina=9");

    await waitFor(() => expect(pedidos()).toHaveLength(2));
    await deixarChegar();
    expect(document.body).not.toHaveTextContent(/nenhum gasto/i);
    ultimaPagina.liberar();

    expect(await linhaDe("Último")).toBeVisible();
    expect(ultimo()).toMatchObject({ page: "2" });
    expect(parametro("pagina")).toBe("3");
    expect(await regiaoGastos()).toHaveTextContent("Página 3 de 3");
  });

  test("ir para a última página não prende o botão voltar", async () => {
    backend
      .quando("GET /api/dashboard", json(200, dezembro))
      .quando(LISTA, json(200, pagina([], { page: 8, totalPages: 3, totalElements: 41 })), paginaDe("Último", 2));
    window.history.replaceState(null, "", "/");
    window.history.pushState(null, "", "/gastos?pagina=9");
    abrirPainel("/gastos?pagina=9");
    await linhaDe("Último");

    act(() => window.history.back());

    expect(await regiaoDados()).toBeVisible();
    expect(endereco()).toBe("/");
  });

  test("página além da última em um mês vazio não fica pedindo sem parar", async () => {
    backend.quando(LISTA, json(200, pagina([], { page: 4 })));
    abrirPainel("/gastos?pagina=5");

    expect(await screen.findByText("Nenhum gasto neste mês.")).toBeVisible();
    await deixarChegar();
    expect(pedidos().length).toBeLessThanOrEqual(2);
  });
});

describe("carregando e falhas", () => {
  test("durante a troca os dados antigos ficam marcados, e só vale o último pedido", async () => {
    const novembro = pendente(lista("Novembro"));
    const outubro = pendente(lista("Outubro"));
    backend.quando(LISTA, lista("Dezembro"), novembro.resposta, outubro.resposta);
    const eu = pessoa();
    abrirPainel("/gastos");
    await linhaDe("Dezembro");
    expect(await regiaoGastos()).not.toHaveAttribute("aria-busy", "true");

    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Mês anterior"));
    expect(titulo()).toHaveTextContent("outubro de 2026");
    expect(await regiaoGastos()).toHaveAttribute("aria-busy", "true");
    expect(await linhaDe("Dezembro")).toBeVisible();

    outubro.liberar();
    await waitFor(async () => expect(await linhaDe("Outubro")).toBeVisible());
    novembro.liberar();
    await deixarChegar();
    expect(await linhaDe("Outubro")).toBeVisible();
    expect(await regiaoGastos()).not.toHaveAttribute("aria-busy", "true");
  });

  test("falha ao trocar de mês tira os gastos antigos e repete o mesmo pedido", async () => {
    backend.quando(LISTA, lista("Dezembro"), semRede(), lista("Novembro"));
    const eu = pessoa();
    abrirPainel("/gastos?categoria=cat-Mercado");
    await linhaDe("Dezembro");
    await eu.click(botao("Mês anterior"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    expect(screen.queryByText("Dezembro")).not.toBeInTheDocument();
    await eu.click(botao("Tentar de novo"));

    expect(await linhaDe("Novembro")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(pedidos()[2]).toEqual(pedidos()[1]);
    expect(pedidos()[2]).toMatchObject({ from: "2026-11-01", categoryId: "cat-Mercado" });
  });

  test("falha ao carregar as opções de filtro mostra o erro e deixa tentar de novo", async () => {
    backend
      .quando("GET /api/expense-categories", erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado."), json(200, categorias))
      .quando("GET /api/credit-cards", json(200, cartoes))
      .quando(LISTA, lista("Feira"));
    const eu = pessoa();
    abrirPainel("/gastos");

    expect(await screen.findByRole("alert")).toHaveTextContent("Algo deu errado do nosso lado.");
    expect(botao("Sair")).toBeEnabled();
    await eu.click(botao("Tentar de novo"));

    expect(await linhaDe("Feira")).toBeVisible();
  });

  test("na primeira carga aparece o carregando, não a lista vazia", async () => {
    backend.quando(LISTA, nunca());
    abrirPainel("/gastos");

    await waitFor(() => expect(pedidos()).toHaveLength(1));
    expect(screen.getByText("Carregando…")).toBeVisible();
    expect(document.body).not.toHaveTextContent(/nenhum gasto/i);
    expect(screen.queryByRole("region", { name: "Gastos do mês" })).not.toBeInTheDocument();
  });

  test("sair durante o carregamento não mostra nada depois", async () => {
    const atrasada = pendente(lista("Feira"));
    backend.quando(LISTA, atrasada.resposta).quando("POST /api/auth/logout", json(200, null));
    const eu = pessoa();
    abrirPainel("/gastos");
    await waitFor(() => expect(pedidos()).toHaveLength(1));

    await eu.click(botao("Sair"));
    await campoTelefone();
    atrasada.liberar();
    await deixarChegar();

    expect(document.body).not.toHaveTextContent("Feira");
    expect(endereco()).toBe("/");
  });
});
