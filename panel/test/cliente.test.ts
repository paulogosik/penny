import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, api } from "../src/api/client";
import { BackendFalso, corpoTravado, erro, html, json, nunca, semRede, vazio } from "./support/backend";
import { dezembro, usuario } from "./support/dados";

const SEM_SERVIDOR = "Não consegui falar com o servidor. Tente de novo em instantes.";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
});

afterEach(() => {
  vi.useRealTimers();
});

async function falha(promessa: Promise<unknown>): Promise<ApiError> {
  const motivo = await promessa.then(
    () => null,
    (e: unknown) => e,
  );
  expect(motivo).toBeInstanceOf(ApiError);
  return motivo as ApiError;
}

describe("chamadas", () => {
  test("cada operação usa a rota, o método e o corpo combinados com o backend", async () => {
    backend
      .quando("GET /api/me", json(200, usuario))
      .quando("POST /api/auth/code", json(200, { expiresAt: "2026-12-29T15:05:00Z" }))
      .quando("POST /api/auth/verify", json(200, usuario))
      .quando("POST /api/auth/logout", vazio())
      .quando("GET /api/dashboard", json(200, dezembro));

    expect(await api.me()).toEqual(usuario);
    await api.requestCode("+5511987654321");
    expect(await api.verifyCode("+5511987654321", "012345")).toEqual(usuario);
    await api.logout();
    expect(await api.dashboard(null)).toEqual(dezembro);
    await api.dashboard("2026-11");

    expect(backend.inesperadas).toEqual([]);
    expect(backend.para("POST /api/auth/code")[0]?.corpo).toEqual({ phoneNumber: "+5511987654321" });
    expect(backend.para("POST /api/auth/verify")[0]?.corpo).toEqual({ phoneNumber: "+5511987654321", code: "012345" });
    expect(backend.para("POST /api/auth/code")[0]?.cabecalhos.get("Content-Type")).toMatch(/^application\/json/);
    expect(backend.para("GET /api/dashboard").map((c) => c.url)).toEqual(["/api/dashboard", "/api/dashboard?month=2026-11"]);
  });

  test("nenhuma chamada manda o cabeçalho do bot nem sai do próprio site", async () => {
    backend
      .quando("GET /api/me", json(200, usuario))
      .quando("POST /api/auth/code", json(200, {}))
      .quando("POST /api/auth/verify", json(200, usuario))
      .quando("POST /api/auth/logout", vazio())
      .quando("GET /api/dashboard", json(200, dezembro));

    await api.me();
    await api.requestCode("+5511987654321");
    await api.verifyCode("+5511987654321", "123456");
    await api.logout();
    await api.dashboard(null);

    expect(backend.chamadas).toHaveLength(5);
    for (const chamada of backend.chamadas) {
      expect(chamada.url).toMatch(/^\/api\//);
      expect(chamada.cabecalhos.has("X-Telegram-User-Id")).toBe(false);
    }
  });
});

describe("erros", () => {
  test("erro do backend mantém status, código e mensagem", async () => {
    backend.quando("POST /api/auth/verify", erro(401, "INVALID_LOGIN_CODE", "Código inválido ou vencido."));

    const e = await falha(api.verifyCode("+5511987654321", "123456"));

    expect(e).toMatchObject({ status: 401, code: "INVALID_LOGIN_CODE", message: "Código inválido ou vencido." });
  });

  test("erro de validação mostra a mensagem do primeiro campo", async () => {
    backend.quando(
      "POST /api/auth/verify",
      erro(400, "VALIDATION_ERROR", "Dados inválidos.", { code: "Digite os 6 números do código.", phoneNumber: "não deve estar em branco" }),
    );

    const e = await falha(api.verifyCode("+5511987654321", "12"));

    expect(e).toMatchObject({ status: 400, code: "VALIDATION_ERROR", message: "Digite os 6 números do código." });
  });

  test("erro de validação sem campos mostra a mensagem geral", async () => {
    backend.quando("GET /api/me", erro(400, "VALIDATION_ERROR", "Dados inválidos."));

    expect((await falha(api.me())).message).toBe("Dados inválidos.");
  });

  test.each([
    ["sem rede", semRede()],
    ["página HTML do proxy", html(502)],
    ["erro sem corpo", vazio(500)],
    ["JSON que não é do backend", json(503, { error: "Service Unavailable" })],
    ["JSON que nem objeto é", json(500, null)],
    ["sucesso que não é JSON", html(200)],
  ])("%s vira a mensagem de servidor indisponível", async (_caso, resposta) => {
    backend.quando("GET /api/me", resposta);

    const e = await falha(api.me());

    expect(e.message).toBe(SEM_SERVIDOR);
    expect(e.status).not.toBe(401);
  });

  test.each([
    ["sem resposta", nunca()],
    ["com o corpo parado no meio", corpoTravado()],
  ])("desiste depois de 30 segundos %s", async (_caso, resposta) => {
    vi.useFakeTimers();
    backend.quando("GET /api/me", resposta);
    let terminou = false;
    const resultado = falha(api.me()).finally(() => {
      terminou = true;
    });

    await vi.advanceTimersByTimeAsync(29_000);
    expect(terminou).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);

    expect((await resultado).message).toBe(SEM_SERVIDOR);
  });
});
