import { type IncomingHttpHeaders, type IncomingMessage, type Server, createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { type ViteDevServer, createServer as createVite } from "vite";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

interface Recebida {
  metodo: string | undefined;
  url: string | undefined;
  cabecalhos: IncomingHttpHeaders;
  brutos: string[];
  corpo: string;
}

const recebidas: Recebida[] = [];
let backend: Server;
let vite: ViteDevServer;
let porta: number;

async function ler(mensagem: IncomingMessage): Promise<string> {
  let corpo = "";
  for await (const parte of mensagem) {
    corpo += parte;
  }
  return corpo;
}

function chamar(metodo: string, caminho: string, cabecalhos: string[] = [], corpo = "") {
  return new Promise<{ status: number | undefined; cabecalhos: IncomingHttpHeaders; corpo: string }>((resolve, reject) => {
    const requisicao = request(
      { host: "localhost", port: porta, method: metodo, path: caminho, headers: ["Host", `localhost:${porta}`, ...cabecalhos] as never },
      (resposta) => {
        ler(resposta).then((texto) => resolve({ status: resposta.statusCode, cabecalhos: resposta.headers, corpo: texto }), reject);
      },
    );
    requisicao.on("error", reject);
    requisicao.end(corpo);
  });
}

beforeAll(async () => {
  backend = createServer((requisicao, resposta) => {
    void ler(requisicao).then((corpo) => {
      recebidas.push({
        metodo: requisicao.method,
        url: requisicao.url,
        cabecalhos: requisicao.headers,
        brutos: requisicao.rawHeaders,
        corpo,
      });
      resposta.writeHead(418, { "Content-Type": "application/json", "Set-Cookie": "penny_session=abc; Path=/api; HttpOnly" });
      resposta.end('{"code":"TESTE"}');
    });
  });
  await new Promise<void>((resolve) => backend.listen(0, "127.0.0.1", resolve));
  process.env.BACKEND_URL = `http://127.0.0.1:${(backend.address() as AddressInfo).port}`;
  vite = await createVite({
    root: fileURLToPath(new URL("..", import.meta.url)),
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    server: { port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    logLevel: "silent",
  });
  await vite.listen();
  porta = (vite.httpServer?.address() as AddressInfo).port;
});

afterAll(async () => {
  delete process.env.BACKEND_URL;
  await vite?.close();
  backend?.closeAllConnections();
  backend?.close();
});

beforeEach(() => {
  recebidas.length = 0;
});

describe("proxy do servidor de desenvolvimento", () => {
  test.each([
    ["como o bot manda", ["X-Telegram-User-Id", "555"]],
    ["em minúsculas", ["x-telegram-user-id", "555"]],
    ["em maiúsculas", ["X-TELEGRAM-USER-ID", "555"]],
    ["repetido", ["X-Telegram-User-Id", "555", "x-telegram-user-id", "777"]],
  ])("remove o cabeçalho do bot (%s)", async (_caso, cabecalhos) => {
    await chamar("GET", "/api/me", [...cabecalhos, "X-Outro", "fica"]);

    expect(recebidas).toHaveLength(1);
    expect(recebidas[0]?.brutos.map((nome) => nome.toLowerCase())).not.toContain("x-telegram-user-id");
    expect(recebidas[0]?.cabecalhos["x-outro"]).toBe("fica");
  });

  test("remove também em POST com corpo", async () => {
    await chamar("POST", "/api/expenses", ["X-Telegram-User-Id", "555", "Content-Type", "application/json", "Content-Length", "2"], "{}");

    expect(recebidas[0]?.cabecalhos).not.toHaveProperty("x-telegram-user-id");
    expect(recebidas[0]?.corpo).toBe("{}");
  });

  test("repassa método, caminho, parâmetros, corpo e cookie, e devolve status e Set-Cookie", async () => {
    const corpo = JSON.stringify({ phoneNumber: "+5511987654321" });

    const resposta = await chamar(
      "POST",
      "/api/auth/code?x=1&y=dois",
      ["Content-Type", "application/json", "Content-Length", String(corpo.length), "Cookie", "penny_session=token"],
      corpo,
    );

    expect(recebidas[0]).toMatchObject({ metodo: "POST", url: "/api/auth/code?x=1&y=dois", corpo });
    expect(recebidas[0]?.cabecalhos.cookie).toBe("penny_session=token");
    expect(resposta.status).toBe(418);
    expect(resposta.cabecalhos["set-cookie"]).toEqual(["penny_session=abc; Path=/api; HttpOnly"]);
    expect(resposta.corpo).toBe('{"code":"TESTE"}');
  });

  test.each(["/", "/actuator/health", "/apiary"])("%s não chega ao backend", async (caminho) => {
    await chamar("GET", caminho);

    expect(recebidas).toHaveLength(0);
  });
});
