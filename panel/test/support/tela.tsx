import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { App } from "../../src/App";
import { type BackendFalso, erro, json } from "./backend";

export const semSessao = erro(401, "NOT_AUTHENTICATED", "Entre no painel para continuar.");
export const codigoEnviado = json(200, { expiresAt: "2026-12-29T15:05:00Z" });

export function pessoa() {
  return userEvent.setup({ advanceTimers: (ms) => vi.isFakeTimers() && vi.advanceTimersByTime(ms) });
}

export function abrirPainel() {
  return render(<App />);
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
