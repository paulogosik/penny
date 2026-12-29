import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Dashboard } from "../src/api/types";
import { BackendFalso, erro, json, nunca, pendente, semRede } from "./support/backend";
import { categoria, dezembro, fatura, mes, usuario } from "./support/dados";
import { abrirPainel, botao, deixarChegar, pessoa, regiaoDados, semSessao } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
  backend.quando("GET /api/me", json(200, usuario));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const mesesPedidos = () => backend.para("GET /api/dashboard").map((c) => c.parametros.get("month"));
const titulo = () => screen.getByRole("heading", { level: 1 });

async function abrirCom(dados: Dashboard) {
  backend.quando("GET /api/dashboard", json(200, dados));
  abrirPainel();
  return regiaoDados();
}

describe("mês", () => {
  test("o primeiro pedido deixa o backend escolher o mês atual", async () => {
    await abrirCom(mes("2026-07", 10));

    expect(titulo()).toHaveTextContent("julho de 2026");
    expect(mesesPedidos()).toEqual([null]);
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("anterior e próximo viram o ano", async () => {
    backend.quando(
      "GET /api/dashboard",
      json(200, mes("2026-12", 10)),
      json(200, mes("2027-01", 20)),
      json(200, mes("2026-12", 30)),
      json(200, mes("2026-11", 40)),
    );
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Próximo mês"));
    expect(titulo()).toHaveTextContent("janeiro de 2027");
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 20,00"));

    await eu.click(botao("Mês anterior"));
    expect(titulo()).toHaveTextContent("dezembro de 2026");
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 30,00"));

    await eu.click(botao("Mês anterior"));
    expect(titulo()).toHaveTextContent("novembro de 2026");
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 40,00"));
    expect(mesesPedidos()).toEqual([null, "2027-01", "2026-12", "2026-11"]);
  });

  test("voltar ao mês atual pede sem o mês e só aparece fora dele", async () => {
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), json(200, mes("2026-11", 20)), json(200, mes("2026-12", 30)));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));

    await eu.click(await screen.findByRole("button", { name: "Voltar ao mês atual" }));

    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 30,00"));
    expect(titulo()).toHaveTextContent("dezembro de 2026");
    expect(mesesPedidos()).toEqual([null, "2026-11", null]);
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("se o mês virou com o painel aberto, voltar ao atual mostra o mês novo", async () => {
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), json(200, mes("2026-11", 20)), json(200, mes("2027-01", 30)));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));
    await eu.click(await screen.findByRole("button", { name: "Voltar ao mês atual" }));

    await waitFor(() => expect(titulo()).toHaveTextContent("janeiro de 2027"));
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("em trocas rápidas vale o último mês pedido, mesmo que outro chegue depois", async () => {
    const novembro = pendente(json(200, mes("2026-11", 11)));
    const outubro = pendente(json(200, mes("2026-10", 22)));
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), novembro.resposta, outubro.resposta);
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Mês anterior"));
    outubro.liberar();
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 22,00"));
    novembro.liberar();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(titulo()).toHaveTextContent("outubro de 2026");
    expect(await regiaoDados()).toHaveTextContent("R$ 22,00");
    expect(await regiaoDados()).not.toHaveTextContent("R$ 11,00");
    expect(mesesPedidos()).toEqual([null, "2026-11", "2026-10"]);
  });

  test.each([
    ["dados", json(200, mes("2026-11", 11))],
    ["erro", semRede()],
    ["401", semSessao],
  ])("resposta de um mês abandonado (%s) não mexe na tela, antes nem depois da resposta certa", async (_caso, resposta) => {
    const antes = pendente(resposta);
    const depois = pendente(resposta);
    const setembro = pendente(json(200, mes("2026-09", 33)));
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), antes.resposta, depois.resposta, setembro.resposta);
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Mês anterior"));

    antes.liberar();
    await deixarChegar();
    expect(await regiaoDados()).toHaveAttribute("aria-busy", "true");
    expect(await regiaoDados()).toHaveTextContent("R$ 10,00");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    setembro.liberar();
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 33,00"));
    depois.liberar();
    await deixarChegar();
    expect(titulo()).toHaveTextContent("setembro de 2026");
    expect(await regiaoDados()).toHaveTextContent("R$ 33,00");
    expect(await regiaoDados()).not.toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("o botão de voltar some ao chegar no mês atual pelas setas", async () => {
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), json(200, mes("2026-11", 20)), json(200, mes("2026-12", 30)));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));
    expect(botao("Voltar ao mês atual")).toBeVisible();

    await eu.click(botao("Próximo mês"));

    expect(titulo()).toHaveTextContent("dezembro de 2026");
    expect(screen.queryByRole("button", { name: "Voltar ao mês atual" })).not.toBeInTheDocument();
  });

  test("enquanto o mês atual não é conhecido, não dá para navegar", async () => {
    backend.quando("GET /api/dashboard", nunca());
    abrirPainel();

    await waitFor(() => expect(backend.para("GET /api/dashboard")).toHaveLength(1));
    expect(screen.getByText("Carregando…")).toBeVisible();
    expect(botao("Mês anterior")).toBeDisabled();
    expect(botao("Próximo mês")).toBeDisabled();
    expect(screen.queryByRole("region", { name: "Resumo do mês" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/NaN|null|undefined|Invalid/);
  });

  test("durante a troca, os dados antigos ficam marcados como desatualizados", async () => {
    const novembro = pendente(json(200, mes("2026-11", 11)));
    backend.quando("GET /api/dashboard", json(200, mes("2026-12", 10)), novembro.resposta);
    const eu = pessoa();
    abrirPainel();
    expect(await regiaoDados()).not.toHaveAttribute("aria-busy", "true");

    await eu.click(botao("Mês anterior"));

    expect(titulo()).toHaveTextContent("novembro de 2026");
    expect(await regiaoDados()).toHaveAttribute("aria-busy", "true");
    expect(await regiaoDados()).toHaveTextContent("R$ 10,00");
    novembro.liberar();
    await waitFor(async () => expect(await regiaoDados()).not.toHaveAttribute("aria-busy", "true"));
    expect(await regiaoDados()).toHaveTextContent("R$ 11,00");
  });

  test("falha ao trocar de mês tira os valores antigos e repete o mesmo mês", async () => {
    backend.quando("GET /api/dashboard", json(200, dezembro), semRede(), json(200, mes("2026-11", 11)));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Mês anterior"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    expect(document.body).not.toHaveTextContent("R$");
    expect(titulo()).toHaveTextContent("novembro de 2026");
    expect(botao("Próximo mês")).toBeEnabled();

    await eu.click(botao("Tentar de novo"));

    expect(await regiaoDados()).toHaveTextContent("R$ 11,00");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mesesPedidos()).toEqual([null, "2026-11", "2026-11"]);
  });

  test("falha na primeira carga mostra o erro e deixa tentar de novo", async () => {
    backend.quando(
      "GET /api/dashboard",
      erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado. Tente novamente em instantes."),
      json(200, dezembro),
    );
    const eu = pessoa();
    abrirPainel();

    expect(await screen.findByRole("alert")).toHaveTextContent("Algo deu errado do nosso lado.");
    expect(botao("Sair")).toBeEnabled();
    expect(botao("Mês anterior")).toBeDisabled();
    expect(document.body).not.toHaveTextContent(/NaN|null|undefined|Invalid/);
    await eu.click(botao("Tentar de novo"));

    expect(await regiaoDados()).toHaveTextContent("R$ 1.250,50");
    expect(mesesPedidos()).toEqual([null, null]);
  });

  test("depois de uma falha dá para ir a outro mês", async () => {
    backend.quando("GET /api/dashboard", json(200, dezembro), semRede(), json(200, mes("2026-10", 22)));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));
    await screen.findByRole("alert");

    await eu.click(botao("Mês anterior"));

    expect(await regiaoDados()).toHaveTextContent("R$ 22,00");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(titulo()).toHaveTextContent("outubro de 2026");
  });
});

describe("totais", () => {
  const total = async (nome: string) => within(await regiaoDados()).getByRole("group", { name: nome });

  test("gastos, renda e saldo em reais", async () => {
    await abrirCom(dezembro);

    expect(await total("Gastos")).toHaveTextContent("R$ 1.250,50");
    expect(await total("Renda")).toHaveTextContent("R$ 5.000,00");
    expect(await total("Saldo")).toHaveTextContent("R$ 3.749,50");
    expect(await total("Saldo")).not.toHaveTextContent("-");
    expect(await total("Saldo")).not.toHaveTextContent("gastou mais");
  });

  test("saldo negativo leva sinal e explicação", async () => {
    await abrirCom({ ...dezembro, totalIncome: 1000, balance: -250.5 });

    expect(await total("Saldo")).toHaveTextContent("-R$ 250,50");
    expect(await total("Saldo")).toHaveTextContent("Você gastou mais do que recebeu");
  });

  test("saldo zero não é tratado como negativo", async () => {
    await abrirCom({ ...dezembro, totalIncome: 1250.5, balance: 0 });

    expect(await total("Saldo")).toHaveTextContent("R$ 0,00");
    expect(await total("Saldo")).not.toHaveTextContent("gastou mais");
  });
});

describe("gastos por categoria", () => {
  const linhas = () =>
    within(screen.getByRole("table", { name: "Gastos por categoria" }))
      .getAllByRole("row")
      .slice(1);
  const barra = (linha: HTMLElement) => within(linha).getByTestId("barra").style.width;

  test("mostra nome, valor e parte dos gastos, na ordem recebida e sem as zeradas", async () => {
    await abrirCom(dezembro);

    const textos = linhas().map((linha) => within(linha).getAllByRole("cell").map((c) => c.textContent?.replace(/\u00a0/g, " ")));
    const nomes = linhas().map((linha) => within(linha).getByRole("rowheader").textContent);
    expect(nomes).toEqual(["Mercado", "Moradia", "Lazer"]);
    expect(textos.map((t) => t.filter(Boolean))).toEqual([
      ["R$ 800,50", "64%"],
      ["R$ 400,00", "32%"],
      ["R$ 50,00", "4%"],
    ]);
  });

  test("a barra é proporcional à maior categoria", async () => {
    await abrirCom({
      ...dezembro,
      totalExpenses: 1000,
      byCategory: [categoria("Mercado", 600), categoria("Moradia", 300), categoria("Lazer", 100)],
    });

    const larguras = linhas().map((linha) => Number.parseFloat(barra(linha)));
    expect(larguras[0]).toBe(100);
    expect(larguras[1]).toBeCloseTo(50, 1);
    expect(larguras[2]).toBeCloseTo(16.67, 1);
    expect(linhas().every((linha) => barra(linha).endsWith("%"))).toBe(true);
  });

  test("fatia minúscula aparece como menos de 1%", async () => {
    await abrirCom({ ...dezembro, totalExpenses: 1000, byCategory: [categoria("Moradia", 999), categoria("Lazer", 1)] });

    expect(linhas()[1]).toHaveTextContent("< 1%");
  });

  test("sem gastos, dá a dica do bot no lugar da tabela", async () => {
    const dados = await abrirCom(mes("2026-12", 0, { byCategory: [categoria("Transporte", 0, 200, 0)], creditCardBills: [fatura("Inter", "2026-12-10", 0)] }));

    expect(dados).toHaveTextContent("Nenhum gasto neste mês.");
    expect(dados).toHaveTextContent(/bot/i);
    expect(screen.queryByRole("table", { name: "Gastos por categoria" })).not.toBeInTheDocument();
    expect(dados).not.toHaveTextContent(/NaN|Infinity|null/);
  });

  test("nome com HTML aparece como texto", async () => {
    const nome = '<img src="x" onerror="alert(1)">';
    await abrirCom({ ...dezembro, byCategory: [categoria(nome, 10, 5, 200)], creditCardBills: [fatura(nome, "2026-12-10", 1)] });

    expect(screen.getAllByText(nome)).toHaveLength(4);
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});

describe("orçamentos", () => {
  const itens = () => within(screen.getByRole("list", { name: "Orçamentos" })).getAllByRole("listitem");
  const medidor = (item: HTMLElement) => within(item).getByRole("meter");

  async function umOrcamento(total: number, orcamento: number, percentual: number | null) {
    await abrirCom({ ...dezembro, byCategory: [categoria("Mercado", total, orcamento, percentual)] });
    const [item] = itens();
    return item!;
  }

  test("lista só as categorias com orçamento, inclusive as sem gasto", async () => {
    await abrirCom(dezembro);

    expect(itens()).toHaveLength(3);
    expect(itens()[0]).toHaveTextContent(/Mercado.*R\$ 800,50 de R\$ 1\.000,00/);
    expect(itens()[1]).toHaveTextContent(/Lazer.*R\$ 50,00 de R\$ 40,00/);
    expect(itens()[2]).toHaveTextContent(/Transporte.*R\$ 0,00 de R\$ 200,00/);
  });

  test("com folga, mostra quanto resta", async () => {
    const item = await umOrcamento(799.9, 1000, 79.9);

    expect(item).toHaveTextContent("Restam R$ 200,10");
    expect(item).not.toHaveTextContent(/perto do limite|passou/i);
    expect(medidor(item)).toHaveAttribute("aria-valuenow", "79.9");
  });

  test("a partir de 80%, avisa que está perto do limite", async () => {
    const item = await umOrcamento(800, 1000, 80);

    expect(item).toHaveTextContent("Restam R$ 200,00");
    expect(item).toHaveTextContent("Perto do limite");
  });

  test("no limite exato, avisa que acabou", async () => {
    const item = await umOrcamento(1000, 1000, 100);

    expect(item).toHaveTextContent("Orçamento todo usado");
    expect(item).not.toHaveTextContent(/restam|passou|perto do limite/i);
  });

  test("quase no limite, com percentual arredondado para 100, ainda resta", async () => {
    const item = await umOrcamento(999.99, 1000, 100);

    expect(item).toHaveTextContent("Restam R$ 0,01");
  });

  test("acima do limite, mostra quanto passou e o nível para em 100%", async () => {
    const item = await umOrcamento(1250, 1000, 125);

    expect(item).toHaveTextContent("Passou R$ 250,00 do orçamento");
    expect(item).not.toHaveTextContent(/restam|perto do limite|todo usado/i);
    expect(medidor(item)).toHaveAttribute("aria-valuenow", "125");
    expect(within(item).getByTestId("medida").style.height).toBe("100%");
  });

  test("o nível acompanha o percentual abaixo do limite", async () => {
    const item = await umOrcamento(250, 1000, 25);

    expect(within(item).getByTestId("medida").style.height).toBe("25%");
  });

  test.each([
    ["sem gasto", 0, "Restam R$ 0,00", "0"],
    ["com gasto", 30, "Passou R$ 30,00 do orçamento", "100"],
  ])("orçamento de zero reais %s", async (_caso, total, texto, valor) => {
    const item = await umOrcamento(total, 0, null);

    expect(item).toHaveTextContent(texto);
    expect(medidor(item)).toHaveAttribute("aria-valuenow", valor);
    expect(item).not.toHaveTextContent(/null|NaN/);
  });

  test("sem nenhum orçamento, a seção não aparece", async () => {
    await abrirCom({ ...dezembro, byCategory: [categoria("Mercado", 10)] });

    expect(screen.queryByText("Orçamentos")).not.toBeInTheDocument();
  });
});

describe("faturas", () => {
  test("mostra cartão, vencimento e total", async () => {
    await abrirCom(dezembro);

    const itens = within(screen.getByRole("list", { name: "Faturas" })).getAllByRole("listitem");
    expect(itens).toHaveLength(2);
    expect(itens[0]).toHaveTextContent(/Nubank.*10\/12\/2026.*R\$ 600,00/);
    expect(itens[1]).toHaveTextContent(/Inter.*31\/12\/2026.*R\$ 0,00/);
  });

  test("sem cartões, ensina a cadastrar pelo bot", async () => {
    const dados = await abrirCom({ ...dezembro, creditCardBills: [] });

    expect(screen.queryByRole("list", { name: "Faturas" })).not.toBeInTheDocument();
    expect(dados).toHaveTextContent(/fecha dia \d+ e vence dia \d+/);
  });
});
