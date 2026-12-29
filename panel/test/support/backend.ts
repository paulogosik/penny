import { vi } from "vitest";

export interface Chamada {
  metodo: string;
  url: string;
  caminho: string;
  parametros: URLSearchParams;
  cabecalhos: Headers;
  corpo: unknown;
}

type Resposta = Response | Promise<Response>;
type Fabrica = (sinal?: AbortSignal | null, chamada?: Chamada) => Resposta;

export function json(status: number, corpo: unknown): Fabrica {
  return () => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
}

export function eco(status: number, base: object = {}): Fabrica {
  return (_sinal, chamada) => json(status, { ...base, ...(chamada?.corpo as object) })();
}

export function arquivaveis(itens: { archived: boolean }[]): Fabrica {
  return (_sinal, chamada) => json(200, itens.filter((item) => !item.archived || chamada?.parametros.get("includeArchived") === "true"))();
}

export function erro(status: number, code: string, message: string, fields?: Record<string, string>): Fabrica {
  return json(status, { code, message, ...(fields ? { fields } : {}) });
}

export function vazio(status = 204): Fabrica {
  return () => new Response(null, { status });
}

export function html(status: number): Fabrica {
  return () =>
    new Response("<html><body><h1>502 Bad Gateway</h1><hr>nginx</body></html>", {
      status,
      headers: { "Content-Type": "text/html" },
    });
}

export function semRede(): Fabrica {
  return () => Promise.reject(new TypeError("Failed to fetch"));
}

export function nunca(): Fabrica {
  return () => new Promise<Response>(() => {});
}

export function corpoTravado(): Fabrica {
  return (sinal) =>
    new Response(
      new ReadableStream({
        start(controle) {
          controle.enqueue(new TextEncoder().encode('{"id":'));
          sinal?.addEventListener("abort", () => controle.error(sinal.reason));
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
}

export function pendente(fabrica: Fabrica): { resposta: Fabrica; liberar: () => void } {
  let liberar = () => {};
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  return { resposta: () => espera.then(() => fabrica()), liberar: () => liberar() };
}

export class BackendFalso {
  readonly chamadas: Chamada[] = [];
  readonly inesperadas: string[] = [];
  private readonly rotas = new Map<string, Fabrica[]>();

  instalar(): this {
    vi.stubGlobal("fetch", (entrada: RequestInfo | URL, opcoes: RequestInit = {}) => this.atender(entrada, opcoes));
    return this;
  }

  quando(rota: string, ...respostas: [Fabrica, ...Fabrica[]]): this {
    this.rotas.set(rota, [...respostas]);
    return this;
  }

  para(rota: string): Chamada[] {
    return this.chamadas.filter((chamada) => `${chamada.metodo} ${chamada.caminho}` === rota);
  }

  private atender(entrada: RequestInfo | URL, opcoes: RequestInit): Promise<Response> {
    const requisicao = entrada instanceof Request ? entrada : null;
    const bruta = requisicao ? requisicao.url : String(entrada);
    const url = new URL(bruta, "http://painel.test");
    const metodo = (opcoes.method ?? requisicao?.method ?? "GET").toUpperCase();
    const rota = `${metodo} ${url.pathname}`;
    const chamada: Chamada = {
      metodo,
      url: bruta,
      caminho: url.pathname,
      parametros: url.searchParams,
      cabecalhos: new Headers(opcoes.headers ?? requisicao?.headers),
      corpo: typeof opcoes.body === "string" ? JSON.parse(opcoes.body) : undefined,
    };
    this.chamadas.push(chamada);

    const fila = this.rotas.get(rota);
    const fabrica = fila && fila.length > 1 ? fila.shift() : fila?.[0];
    if (!fabrica) {
      this.inesperadas.push(rota);
      return Promise.reject(new Error(`Rota não preparada no teste: ${rota}`));
    }

    const sinal = opcoes.signal;
    return new Promise<Response>((resolve, reject) => {
      if (sinal?.aborted) {
        reject(sinal.reason);
        return;
      }
      sinal?.addEventListener("abort", () => reject(sinal.reason));
      Promise.resolve(fabrica(sinal, chamada)).then(resolve, reject);
    });
  }
}
