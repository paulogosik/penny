import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";
import { App } from "../../src/App";
import { type BackendFalso, arquivaveis, erro, json } from "./backend";
import { cartoes, categorias, usuario } from "./dados";

export const semSessao = erro(401, "NOT_AUTHENTICATED", "Entre no painel para continuar.");
export const codigoEnviado = json(200, { expiresAt: "2026-12-29T15:05:00Z" });

export function pessoa() {
  return userEvent.setup({ advanceTimers: (ms) => vi.isFakeTimers() && vi.advanceTimersByTime(ms) });
}

export function abrirPainel(endereco = "/") {
  window.history.replaceState(null, "", endereco);
  return render(<App />);
}

export const endereco = () => `${window.location.pathname}${window.location.search}`;
export const parametro = (nome: string) => new URLSearchParams(window.location.search).get(nome);

export function fixarHoje(instante: string) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(instante) });
}

export function prepararGastos(backend: BackendFalso) {
  return backend
    .quando("GET /api/me", json(200, usuario))
    .quando("GET /api/expense-categories", arquivaveis(categorias))
    .quando("GET /api/credit-cards", arquivaveis(cartoes));
}

export const regiaoGastos = () => screen.findByRole("region", { name: "Gastos do mês" });

export async function linhasDeGastos() {
  const tabela = await screen.findByRole("table", { name: "Gastos" });
  return within(tabela).getAllByRole("row").slice(1);
}

export function linhaDe(descricao: string) {
  return waitFor(() => {
    const linhas = within(screen.getByRole("table", { name: "Gastos" })).getAllByRole("row").slice(1);
    const linha = linhas.find((l) => within(l).getByRole("rowheader").textContent?.startsWith(descricao));
    if (!linha) {
      throw new Error(`Gasto não está na tela: ${descricao}`);
    }
    return linha;
  });
}

export function apertarEsc(dialogo: HTMLElement) {
  act(() => {
    if (dialogo.dispatchEvent(new Event("cancel", { cancelable: true }))) {
      (dialogo as HTMLDialogElement).close();
    }
  });
}

export const campoTelefone = () => screen.findByLabelText("Telefone");
export const campoCodigo = () => screen.findByLabelText("Código");
export const botao = (name: string | RegExp) => screen.getByRole("button", { name });
export const regiaoDados = () => screen.findByRole("region", { name: "Resumo do mês" });

export async function passarTempo(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export async function deixarChegar() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

export async function chegarNoCodigo(backend: BackendFalso, eu = pessoa(), telefone = "11 98765-4321") {
  backend.quando("GET /api/me", semSessao).quando("POST /api/auth/code", codigoEnviado);
  abrirPainel();
  await eu.type(await campoTelefone(), telefone);
  await eu.click(botao("Receber código"));
  return { eu, codigo: await campoCodigo() };
}

export const regiao = (name: string) => screen.findByRole("region", { name });
export const semDialogo = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

export function itemDe(lista: string, comeco: string) {
  return waitFor(() => {
    const itens = within(screen.getByRole("list", { name: lista })).getAllByRole("listitem");
    const item = itens.find((candidato) => candidato.textContent?.startsWith(comeco));
    if (!item) {
      throw new Error(`Não está na lista ${lista}: ${comeco}`);
    }
    return item;
  });
}

export async function abrirDialogo(eu: ReturnType<typeof pessoa>, nomeBotao: string, titulo: string) {
  await eu.click(await screen.findByRole("button", { name: nomeBotao }));
  const dialogo = await screen.findByRole("dialog", { name: titulo });
  const campo = (nome: string) => within(dialogo).getByLabelText<HTMLInputElement>(nome);
  return {
    dialogo,
    campo,
    opcoes: (nome: string) => within(campo(nome)).getAllByRole("option").map((opcao) => opcao.textContent),
    data: (nome: string, valor: string) => fireEvent.change(campo(nome), { target: { value: valor } }),
    escolher: (nome: string, opcao: string) => eu.selectOptions(campo(nome), opcao),
    apertar: (nome: string) => eu.click(within(dialogo).getByRole("button", { name: nome })),
    preencher: async (nome: string, valor: string) => {
      await eu.clear(campo(nome));
      if (valor) {
        await eu.type(campo(nome), valor);
      }
    },
  };
}

export type Dialogo = Awaited<ReturnType<typeof abrirDialogo>>;
