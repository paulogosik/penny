import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BackendFalso, erro, html, json, pendente, semRede } from "./support/backend";
import { dezembro, usuario } from "./support/dados";
import { abrirPainel, botao, campoCodigo, campoTelefone, chegarNoCodigo, codigoEnviado, passarTempo, pessoa, regiaoDados, semSessao } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const muitosPedidos = erro(429, "LOGIN_CODE_RATE_LIMITED", "Acabei de te enviar um código. Espere um minuto para pedir outro.");
const codigoInvalido = erro(401, "INVALID_LOGIN_CODE", "Código inválido ou vencido. Confira o número ou peça um código novo.");

describe("pedir o código", () => {
  test("envia o telefone em E.164 e passa para a etapa do código", async () => {
    const { codigo } = await chegarNoCodigo(backend);

    expect(backend.para("POST /api/auth/code").map((c) => c.corpo)).toEqual([{ phoneNumber: "+5511987654321" }]);
    expect(screen.getByText(/\+55 \(11\) 98765-4321/)).toBeVisible();
    expect(codigo).toHaveFocus();
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();
  });

  test("Enter no campo também envia", async () => {
    backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", codigoEnviado);
    const eu = pessoa();
    abrirPainel();

    await eu.type(await campoTelefone(), "11987654321{Enter}");

    expect(await campoCodigo()).toBeVisible();
    expect(backend.para("POST /api/auth/code")).toHaveLength(1);
  });

  test.each(["", "98765-4321", "abc", "+55 11 98765"])("telefone inválido (%j) mostra erro sem chamar o backend", async (digitado) => {
    backend.quando("GET /api/me", semSessao);
    const eu = pessoa();
    abrirPainel();
    const campo = await campoTelefone();
    if (digitado) {
      await eu.type(campo, digitado);
    }

    await eu.click(botao("Receber código"));

    expect(await screen.findByRole("alert")).toHaveTextContent(/DDD/);
    expect(campo).toHaveValue(digitado);
    expect(backend.para("POST /api/auth/code")).toHaveLength(0);
  });

  test("dois cliques geram um pedido só", async () => {
    const espera = pendente(codigoEnviado);
    backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", espera.resposta);
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11987654321");

    await eu.dblClick(botao("Receber código"));
    expect(botao("Enviando…")).toBeDisabled();
    await eu.type(await campoTelefone(), "{Enter}");
    espera.liberar();

    await campoCodigo();
    expect(backend.para("POST /api/auth/code")).toHaveLength(1);
  });

  test.each([
    ["número sem conta", erro(404, "PHONE_NUMBER_NOT_REGISTERED", "Não encontrei uma conta com esse número. Abra o bot no Telegram."), "Não encontrei uma conta com esse número. Abra o bot no Telegram."],
    ["Telegram fora", erro(502, "TELEGRAM_UNAVAILABLE", "Não consegui enviar o código pelo Telegram agora."), "Não consegui enviar o código pelo Telegram agora."],
    ["sem rede", semRede(), "Não consegui falar com o servidor. Tente de novo em instantes."],
    ["proxy sem backend", html(502), "Não consegui falar com o servidor. Tente de novo em instantes."],
  ])("%s: mostra a mensagem e mantém o telefone digitado", async (_caso, falha, mensagem) => {
    backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", falha, codigoEnviado);
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11 98765-4321");

    await eu.click(botao("Receber código"));

    expect(await screen.findByRole("alert")).toHaveTextContent(mensagem);
    expect(await campoTelefone()).toHaveValue("11 98765-4321");
    expect(screen.queryByRole("button", { name: "Já tenho um código" })).not.toBeInTheDocument();

    await eu.click(botao("Receber código"));
    expect(await campoCodigo()).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("quem já recebeu um código pode usá-lo mesmo com o pedido recusado por limite", async () => {
    backend
      .quando("GET /api/me", semSessao)
      .quando("POST /api/auth/code", muitosPedidos)
      .quando("POST /api/auth/verify", json(200, usuario))
      .quando("GET /api/dashboard", json(200, dezembro));
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11987654321");
    await eu.click(botao("Receber código"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Espere um minuto");

    await eu.click(botao("Já tenho um código"));

    expect(await campoCodigo()).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(botao("Enviar outro código")).toBeEnabled();
    expect(backend.para("POST /api/auth/code")).toHaveLength(1);

    await eu.type(await campoCodigo(), "123456");
    await eu.click(botao("Entrar"));
    await regiaoDados();
    expect(backend.para("POST /api/auth/verify")[0]?.corpo).toEqual({ phoneNumber: "+5511987654321", code: "123456" });
  });
});

test("a tela decide pelo código do erro, não pelo texto", async () => {
  backend
    .quando("GET /api/me", semSessao)
    .quando("POST /api/auth/code", erro(429, "LOGIN_CODE_RATE_LIMITED", "Texto qualquer A."))
    .quando("POST /api/auth/verify", erro(401, "INVALID_LOGIN_CODE", "Texto qualquer B."));
  const eu = pessoa();
  abrirPainel();
  await eu.type(await campoTelefone(), "11987654321");
  await eu.click(botao("Receber código"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Texto qualquer A.");

  await eu.click(botao("Já tenho um código"));
  await eu.type(await campoCodigo(), "999999");
  await eu.click(botao("Entrar"));

  expect(await screen.findByRole("alert")).toHaveTextContent("Texto qualquer B.");
  expect(await campoCodigo()).toHaveValue("");
});

describe("conferir o código", () => {
  test("código certo entra direto no dashboard", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", json(200, usuario)).quando("GET /api/dashboard", json(200, dezembro));

    await eu.type(codigo, "012345");
    await eu.click(botao("Entrar"));

    expect(await regiaoDados()).toHaveTextContent("R$ 1.250,50");
    expect(screen.getByText("Ana Souza")).toBeVisible();
    expect(backend.para("POST /api/auth/verify").map((c) => c.corpo)).toEqual([{ phoneNumber: "+5511987654321", code: "012345" }]);
    expect(backend.para("GET /api/me")).toHaveLength(1);
  });

  test("o campo só aceita 6 dígitos e ajuda o celular a preencher", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);

    expect(codigo).toHaveAttribute("autocomplete", "one-time-code");
    expect(codigo).toHaveAttribute("inputmode", "numeric");
    expect(botao("Entrar")).toBeDisabled();

    await eu.type(codigo, "12a34");
    expect(codigo).toHaveValue("1234");
    expect(botao("Entrar")).toBeDisabled();

    await eu.type(codigo, "5678");
    expect(codigo).toHaveValue("123456");
    expect(botao("Entrar")).toBeEnabled();
  });

  test("colar o código com espaço funciona", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);

    await eu.click(codigo);
    await eu.paste("123 456");

    expect(codigo).toHaveValue("123456");
  });

  test("Enter com código incompleto não chama o backend", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);

    await eu.type(codigo, "123{Enter}");

    expect(backend.para("POST /api/auth/verify")).toHaveLength(0);
  });

  test("dois envios geram uma conferência só", async () => {
    const espera = pendente(json(200, usuario));
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", espera.resposta).quando("GET /api/dashboard", json(200, dezembro));

    await eu.type(codigo, "123456{Enter}{Enter}");
    expect(botao("Entrando…")).toBeDisabled();
    expect(botao("Trocar número")).toBeDisabled();
    expect(botao(/enviar outro código/i)).toBeDisabled();
    espera.liberar();

    await regiaoDados();
    expect(backend.para("POST /api/auth/verify")).toHaveLength(1);
  });

  test("código errado: avisa, limpa o campo e continua na mesma etapa", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", codigoInvalido);
    await eu.type(codigo, "999999");

    await eu.click(botao("Entrar"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Código inválido ou vencido.");
    expect(await campoCodigo()).toHaveValue("");
    expect(await campoCodigo()).toHaveFocus();
    expect(screen.queryByText(/sessão terminou/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Telefone")).not.toBeInTheDocument();
  });

  test("tentativas demais: avisa e continua na mesma etapa", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", erro(429, "TOO_MANY_LOGIN_ATTEMPTS", "Muitas tentativas com esse código. Peça um código novo."));
    await eu.type(codigo, "999999");

    await eu.click(botao("Entrar"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Peça um código novo.");
    expect(await campoCodigo()).toBeVisible();
  });

  test.each([
    ["sem rede", semRede()],
    ["erro interno", erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado. Tente novamente em instantes.")],
  ])("%s: avisa e mantém o código para tentar de novo", async (_caso, falha) => {
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", falha, json(200, usuario)).quando("GET /api/dashboard", json(200, dezembro));
    await eu.type(codigo, "123456");
    await eu.click(botao("Entrar"));

    expect(await screen.findByRole("alert")).toHaveTextContent(/servidor|nosso lado/);
    expect(await campoCodigo()).toHaveValue("123456");

    await eu.click(botao("Entrar"));
    expect(await regiaoDados()).toBeVisible();
  });
});

describe("pedir outro código", () => {
  test("só libera depois de 60 segundos, mostrando quanto falta", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await chegarNoCodigo(backend);

    expect(botao(/enviar outro código/i)).toBeDisabled();
    expect(botao(/enviar outro código/i)).toHaveTextContent(/\b(60|59) s/);
    await passarTempo(30_000);
    expect(botao(/enviar outro código/i)).toBeDisabled();
    expect(botao(/enviar outro código/i)).toHaveTextContent(/\b(30|29|28) s/);
    await passarTempo(27_000);
    expect(botao(/enviar outro código/i)).toBeDisabled();
    await passarTempo(4_000);

    expect(botao("Enviar outro código")).toBeEnabled();
  });

  test("a contagem segue o relógio mesmo se a aba ficar suspensa", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await chegarNoCodigo(backend);

    vi.setSystemTime(Date.now() + 61_000);
    await passarTempo(1_100);

    expect(botao("Enviar outro código")).toBeEnabled();
  });

  test("quem chegou por ter um código pode pedir outro na hora, e aí a contagem começa", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", muitosPedidos, codigoEnviado);
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11987654321");
    await eu.click(botao("Receber código"));
    await eu.click(await screen.findByRole("button", { name: "Já tenho um código" }));
    await campoCodigo();

    await eu.click(botao("Enviar outro código"));

    await waitFor(() => expect(botao(/enviar outro código/i)).toHaveTextContent(/\b(60|59) s/));
    expect(botao(/enviar outro código/i)).toBeDisabled();
    await passarTempo(61_000);
    expect(botao("Enviar outro código")).toBeEnabled();
  });

  test("reenviar confirma, limpa o campo e recomeça a contagem", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", codigoInvalido);
    await eu.type(codigo, "999999");
    await eu.click(botao("Entrar"));
    await screen.findByRole("alert");
    await eu.type(await campoCodigo(), "12");
    await passarTempo(61_000);

    await eu.click(botao("Enviar outro código"));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Enviamos um código novo."));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(await campoCodigo()).toHaveValue("");
    expect(await campoCodigo()).toHaveFocus();
    expect(botao(/enviar outro código/i)).toBeDisabled();
    expect(botao(/enviar outro código/i)).toHaveTextContent(/\b(60|59) s/);
    expect(backend.para("POST /api/auth/code").map((c) => c.corpo)).toEqual([
      { phoneNumber: "+5511987654321" },
      { phoneNumber: "+5511987654321" },
    ]);
    await passarTempo(61_000);
    expect(botao("Enviar outro código")).toBeEnabled();
  });

  test("se o reenvio falhar, avisa e deixa tentar de novo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { eu, codigo } = await chegarNoCodigo(backend);
    await eu.type(codigo, "12");
    await passarTempo(61_000);
    backend.quando("POST /api/auth/code", erro(502, "TELEGRAM_UNAVAILABLE", "Não consegui enviar o código pelo Telegram agora."));

    await eu.click(botao("Enviar outro código"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui enviar o código pelo Telegram agora.");
    expect(botao("Enviar outro código")).toBeEnabled();
    expect(await campoCodigo()).toHaveValue("12");
  });

  test("trocar o número depois do limite de pedidos não traz o erro antigo de volta", async () => {
    backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", muitosPedidos);
    const eu = pessoa();
    abrirPainel();
    await eu.type(await campoTelefone(), "11987654321");
    await eu.click(botao("Receber código"));
    await eu.click(await screen.findByRole("button", { name: "Já tenho um código" }));
    await campoCodigo();

    await eu.click(botao("Trocar número"));

    expect(await campoTelefone()).toHaveValue("11987654321");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Já tenho um código" })).not.toBeInTheDocument();
  });

  test("trocar o número volta com o telefone preenchido e sem erros antigos", async () => {
    const { eu, codigo } = await chegarNoCodigo(backend);
    backend.quando("POST /api/auth/verify", codigoInvalido);
    await eu.type(codigo, "999999");
    await eu.click(botao("Entrar"));
    await screen.findByRole("alert");

    await eu.click(botao("Trocar número"));

    const telefone = await campoTelefone();
    expect(telefone).toHaveValue("11 98765-4321");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await eu.clear(telefone);
    await eu.type(telefone, "21 99876-5432");
    await eu.click(botao("Receber código"));
    expect(await campoCodigo()).toHaveValue("");
    expect(screen.getByText(/\+55 \(21\) 99876-5432/)).toBeVisible();
    expect(backend.para("POST /api/auth/code")[1]?.corpo).toEqual({ phoneNumber: "+5521998765432" });
  });
});
