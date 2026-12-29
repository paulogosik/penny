import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BackendFalso, erro, html, json, pendente, semRede, vazio } from "./support/backend";
import { dezembro, mes, usuario } from "./support/dados";
import { abrirPainel, botao, campoCodigo, campoTelefone, codigoEnviado, deixarChegar, pessoa, regiaoDados, semSessao } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const entrou = () => backend.quando("GET /api/me", json(200, usuario)).quando("GET /api/dashboard", json(200, dezembro));

describe("ao abrir o painel", () => {
  test("com sessão, vai direto para o dashboard", async () => {
    entrou();

    abrirPainel();

    expect(await screen.findByText("Ana Souza")).toBeVisible();
    expect(await regiaoDados()).toHaveTextContent("R$ 1.250,50");
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();
  });

  test("sem sessão, mostra o login sem aviso de erro", async () => {
    backend.quando("GET /api/me", semSessao);

    abrirPainel();

    expect(await campoTelefone()).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/sessão terminou/i)).not.toBeInTheDocument();
    expect(backend.para("GET /api/dashboard")).toHaveLength(0);
  });

  test("enquanto espera a resposta, não mostra nem login nem dashboard", async () => {
    const espera = pendente(json(200, usuario));
    backend.quando("GET /api/me", espera.resposta).quando("GET /api/dashboard", json(200, dezembro));

    abrirPainel();

    await waitFor(() => expect(backend.para("GET /api/me")).toHaveLength(1));
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    espera.liberar();
    expect(await screen.findByRole("button", { name: "Sair" })).toBeVisible();
  });

  test.each([
    ["sem rede", semRede()],
    ["proxy sem backend", html(502)],
    ["erro interno", erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado. Tente novamente em instantes.")],
  ])("%s: mostra o erro, não o login, e deixa tentar de novo", async (_caso, falha) => {
    backend.quando("GET /api/me", falha, json(200, usuario)).quando("GET /api/dashboard", json(200, dezembro));
    const eu = pessoa();

    abrirPainel();

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent(/servidor|nosso lado/);
    expect(alerta).not.toHaveTextContent(/nginx|fetch|Bad Gateway/i);
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();

    await eu.click(botao("Tentar de novo"));

    expect(await screen.findByText("Ana Souza")).toBeVisible();
    expect(backend.para("GET /api/me")).toHaveLength(2);
  });

  test("pessoa sem nome não quebra o topo nem mostra null", async () => {
    backend.quando("GET /api/me", json(200, { ...usuario, name: null })).quando("GET /api/dashboard", json(200, dezembro));

    abrirPainel();

    expect(await screen.findByRole("button", { name: "Sair" })).toBeVisible();
    await regiaoDados();
    expect(document.body).not.toHaveTextContent(/null|undefined/);
  });
});

describe("sair", () => {
  test("encerra a sessão no backend e tira os dados da tela", async () => {
    entrou().quando("POST /api/auth/logout", vazio());
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Sair"));

    expect(await campoTelefone()).toBeVisible();
    expect(backend.para("POST /api/auth/logout")).toHaveLength(1);
    expect(document.body).not.toHaveTextContent(/R\$|Ana Souza|Mercado/);
    expect(screen.queryByText(/sessão terminou/i)).not.toBeInTheDocument();
  });

  test.each([
    ["sem rede", semRede()],
    ["erro interno", erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado. Tente novamente em instantes.")],
  ])("se falhar (%s), continua dentro e avisa", async (_caso, falha) => {
    entrou().quando("POST /api/auth/logout", falha);
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Sair"));

    expect(await screen.findByRole("alert")).toHaveTextContent(/^Você continua conectado\. .*(servidor|nosso lado)/);
    expect(await regiaoDados()).toHaveTextContent("R$ 1.250,50");
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();
    expect(botao("Sair")).toBeEnabled();

    await eu.click(botao("Mês anterior"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("se a sessão já não existe, vai para o login", async () => {
    entrou().quando("POST /api/auth/logout", semSessao);
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Sair"));

    expect(await campoTelefone()).toBeVisible();
  });

  test.each([
    ["com dados", json(200, mes("2026-11", 77))],
    ["com 401", semSessao],
    ["com erro", semRede()],
  ])("resposta do dashboard que chega depois de sair é ignorada (%s)", async (_caso, resposta) => {
    const atrasada = pendente(resposta);
    entrou()
      .quando("GET /api/dashboard", json(200, dezembro), atrasada.resposta)
      .quando("POST /api/auth/logout", vazio());
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));

    await eu.click(botao("Sair"));
    await campoTelefone();
    atrasada.liberar();
    await deixarChegar();

    expect(await campoTelefone()).toBeVisible();
    expect(document.body).not.toHaveTextContent("R$");
    expect(screen.queryByText(/sessão terminou/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test.each([
    ["com dados", json(200, mes("2026-11", 77))],
    ["com 401", semSessao],
  ])("entrar com outra conta não mostra nada da anterior, nem se a resposta dela chegar atrasada %s", async (_caso, resposta) => {
    const daAna = pendente(resposta);
    const doBruno = pendente(json(200, mes("2026-12", 33)));
    entrou()
      .quando("GET /api/dashboard", json(200, dezembro), daAna.resposta, doBruno.resposta)
      .quando("POST /api/auth/logout", vazio())
      .quando("POST /api/auth/code", codigoEnviado)
      .quando("POST /api/auth/verify", json(200, { ...usuario, id: "outra", name: "Bruno Lima" }));
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();
    await eu.click(botao("Mês anterior"));
    await eu.click(botao("Sair"));

    expect(await campoTelefone()).toHaveValue("");
    await eu.type(await campoTelefone(), "21 99876-5432");
    await eu.click(botao("Receber código"));
    await eu.type(await campoCodigo(), "123456");
    await eu.click(botao("Entrar"));

    expect(await screen.findByText("Bruno Lima")).toBeVisible();
    expect(document.body).not.toHaveTextContent(/Ana Souza|1\.250,50|Moradia|Nubank/);
    daAna.liberar();
    await deixarChegar();
    expect(screen.getByText("Bruno Lima")).toBeVisible();
    expect(document.body).not.toHaveTextContent("R$");
    doBruno.liberar();
    await waitFor(async () => expect(await regiaoDados()).toHaveTextContent("R$ 33,00"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("dezembro de 2026");
    expect(backend.para("GET /api/dashboard").map((c) => c.parametros.get("month"))).toEqual([null, "2026-11", null]);

    await eu.click(botao("Sair"));
    expect(await campoTelefone()).toHaveValue("");
  });
});

describe("sessão vencida", () => {
  test("401 na primeira carga do dashboard leva ao login com aviso", async () => {
    backend.quando("GET /api/me", json(200, usuario)).quando("GET /api/dashboard", semSessao);

    abrirPainel();

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });

  test("401 ao trocar de mês leva ao login com aviso e tira os dados da tela", async () => {
    entrou().quando("GET /api/dashboard", json(200, dezembro), semSessao);
    const eu = pessoa();
    abrirPainel();
    await regiaoDados();

    await eu.click(botao("Mês anterior"));

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
    expect(document.body).not.toHaveTextContent("R$");
  });

  test("o aviso some depois de entrar de novo e sair", async () => {
    backend
      .quando("GET /api/me", json(200, usuario))
      .quando("GET /api/dashboard", semSessao, json(200, dezembro))
      .quando("POST /api/auth/code", codigoEnviado)
      .quando("POST /api/auth/verify", json(200, usuario))
      .quando("POST /api/auth/logout", vazio());
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11987654321");
    await eu.click(botao("Receber código"));
    await eu.type(await campoCodigo(), "123456");
    await eu.click(botao("Entrar"));
    await regiaoDados();

    await eu.click(botao("Sair"));

    expect(await campoTelefone()).toBeVisible();
    expect(screen.queryByText(/sessão terminou/i)).not.toBeInTheDocument();
  });
});

test("o painel não guarda nada no navegador em nenhum momento", async () => {
  const guardar = vi.spyOn(Storage.prototype, "setItem");
  const cookie = vi.spyOn(Document.prototype, "cookie", "set");
  backend
    .quando("POST /api/auth/logout", vazio())
    .quando("GET /api/me", semSessao)
    .quando("POST /api/auth/code", codigoEnviado)
    .quando("POST /api/auth/verify", json(200, usuario))
    .quando("GET /api/dashboard", json(200, dezembro));
  const eu = pessoa();
  abrirPainel();
  await eu.type(await campoTelefone(), "11987654321");
  await eu.click(botao("Receber código"));
  await eu.type(await campoCodigo(), "123456");
  await eu.click(botao("Entrar"));
  await regiaoDados();
  await eu.click(botao("Mês anterior"));
  await waitFor(async () => expect(await regiaoDados()).not.toHaveAttribute("aria-busy", "true"));
  await eu.click(botao("Sair"));
  await campoTelefone();

  expect(guardar).not.toHaveBeenCalled();
  expect(cookie).not.toHaveBeenCalled();
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
  expect(document.cookie).toBe("");
});
