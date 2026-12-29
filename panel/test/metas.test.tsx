import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, eco, json } from "./support/backend";
import { meta, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, itemDe, pessoa, semDialogo } from "./support/tela";

const LISTA = "GET /api/goals";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
  backend.quando("GET /api/me", json(200, usuario)).quando(LISTA, json(200, [meta("Viagem", { targetDate: "2027-12-31" })]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

describe("lista", () => {
  test("em andamento mostra quanto falta e o prazo", async () => {
    abrirPainel("/metas");

    const item = await itemDe("Metas", "Viagem");
    expect(item).toHaveTextContent("R$ 500,00 de R$ 2.000,00");
    expect(item).toHaveTextContent("Faltam R$ 1.500,00");
    expect(item).toHaveTextContent("Até 31/12/2027");
    expect(item).not.toHaveTextContent("Meta alcançada");
    expect(within(item).getByRole("meter")).toHaveAttribute("aria-valuenow", "25");
    expect(within(item).getByTestId("medida").style.height).toBe("25%");
    expect(document.title).toBe("Metas · Penny");
    expect(screen.getByRole("heading", { level: 1, name: "Metas" })).toBeVisible();
  });

  test("alcançada não fala em faltar, e o nível para em 100%", async () => {
    backend.quando(LISTA, json(200, [meta("Reserva", { savedAmount: 2500, progressPercent: 125, achievedAt: "2026-12-01T00:00:00Z" })]));
    abrirPainel("/metas");

    const item = await itemDe("Metas", "Reserva");
    expect(item).toHaveTextContent("Meta alcançada");
    expect(item).not.toHaveTextContent(/Faltam|Até|null/);
    expect(within(item).getByRole("meter")).toHaveAttribute("aria-valuenow", "125");
    expect(within(item).getByTestId("medida").style.height).toBe("100%");
  });

  test("arredondada para 100% mas sem alcançar ainda mostra o que falta", async () => {
    backend.quando(LISTA, json(200, [meta("Quase", { savedAmount: 1999.99, progressPercent: 100 })]));
    abrirPainel("/metas");

    const item = await itemDe("Metas", "Quase");
    expect(item).toHaveTextContent("Faltam R$ 0,01");
    expect(within(item).getByTestId("percentual")).toHaveAttribute("data-percent", "99");
  });

  test("sem metas, explica", async () => {
    backend.quando(LISTA, json(200, []));
    abrirPainel("/metas");

    expect(await screen.findByText("Nenhuma meta.")).toBeVisible();
  });
});

describe("diálogo", () => {
  test.each([
    ["vazio", "", 0],
    ["preenchido", "250,50", 250.5],
  ])("cria com guardado %s", async (_caso, guardado, enviado) => {
    backend.quando("POST /api/goals", eco(201, meta("Reserva")));
    const eu = pessoa();
    abrirPainel("/metas");
    const d = await abrirDialogo(eu, "Nova meta", "Nova meta");
    expect(d.campo("Nome")).toHaveAttribute("maxlength", "100");
    await d.preencher("Nome", " Reserva ");
    await d.preencher("Valor da meta", "10.000");
    await d.preencher("Já guardado", guardado);
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/goals").map((c) => c.corpo)).toEqual([{ name: "Reserva", targetAmount: 10000, savedAmount: enviado, targetDate: null }]);
  });

  test("mudar só o nome mantém o valor guardado e a data", async () => {
    backend.quando("PUT /api/goals/meta-Viagem", json(200, meta("Viagem")));
    const eu = pessoa();
    abrirPainel("/metas");
    const d = await abrirDialogo(eu, "Editar Viagem", "Editar meta");
    expect(d.campo("Já guardado")).toHaveValue("500,00");
    await d.preencher("Nome", "Férias");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/goals/meta-Viagem")[0]?.corpo).toEqual({ name: "Férias", targetAmount: 2000, savedAmount: 500, targetDate: "2027-12-31" });
  });

  test("tirar a data manda null", async () => {
    backend.quando("PUT /api/goals/meta-Viagem", json(200, meta("Viagem")));
    const eu = pessoa();
    abrirPainel("/metas");
    const d = await abrirDialogo(eu, "Editar Viagem", "Editar meta");
    d.data("Data", "");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para("PUT /api/goals/meta-Viagem")[0]?.corpo).toMatchObject({ targetDate: null });
  });

  test.each([
    ["Nome", " ", "Digite um nome."],
    ["Valor da meta", "", "Digite um valor como 45,90."],
    ["Valor da meta", "0", "Digite um valor como 45,90."],
    ["Valor da meta", "10.000.000.000", "Esse valor é alto demais."],
    ["Já guardado", "abc", "Digite um valor como 500,00 ou deixe vazio."],
    ["Já guardado", "-1", "Digite um valor como 500,00 ou deixe vazio."],
    ["Já guardado", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j não vai ao backend", async (campo, valor, mensagem) => {
    const eu = pessoa();
    abrirPainel("/metas");
    const d = await abrirDialogo(eu, "Editar Viagem", "Editar meta");
    await d.preencher(campo, valor);
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(d.campo(campo)).toBeInvalid();
    expect(d.campo(campo)).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
  });
});
