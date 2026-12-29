import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { BackendFalso, json } from "./support/backend";
import { parcelamento, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, fixarHoje, itemDe, pessoa } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
  backend
    .quando("GET /api/me", json(200, usuario))
    .quando("GET /api/installment-plans", json(200, [parcelamento("Fone", [33.33, 33.33, 33.34]), parcelamento("Tênis", [100, 100])]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

test("cada compra mostra total, cartão, data e a última fatura", async () => {
  abrirPainel("/parcelamentos");

  const item = await itemDe("Parcelamentos", "Fone");
  expect(item).toHaveTextContent("Mercado");
  expect(item).toHaveTextContent("Nubank");
  expect(item).toHaveTextContent("15/12/2026");
  expect(item).toHaveTextContent("R$ 100,00");
  expect(item).toHaveTextContent("3 parcelas, a última na fatura de abril de 2027");
  expect(within(item).queryByRole("button", { name: "Editar Fone" })).not.toBeInTheDocument();
  expect(document.title).toBe("Parcelamentos · Penny");
  expect(screen.getByRole("heading", { level: 1, name: "Parcelamentos" })).toBeVisible();
});

test("abre as parcelas com o valor de cada uma, inclusive a diferença de centavos", async () => {
  const eu = pessoa();
  abrirPainel("/parcelamentos");
  const item = await itemDe("Parcelamentos", "Fone");
  const resumo = within(item).getByText("Ver parcelas de Fone");
  expect(resumo.closest("details")).not.toHaveAttribute("open");

  await eu.click(resumo);

  expect(resumo.closest("details")).toHaveAttribute("open");
  const textos = within(within(item).getByRole("list", { name: "Parcelas de Fone" }))
    .getAllByRole("listitem")
    .map((parcela) => parcela.textContent?.replace(/\u00a0/g, " "));
  expect(textos).toHaveLength(3);
  expect(textos[0]).toMatch(/1 de 3.*fevereiro de 2027.*R\$ 33,33/);
  expect(textos[2]).toMatch(/3 de 3.*abril de 2027.*R\$ 33,34/);
});

test("excluir avisa quantas parcelas e o total", async () => {
  const eu = pessoa();
  abrirPainel("/parcelamentos");
  const d = await abrirDialogo(eu, "Excluir Fone", "Excluir parcelamento?");

  expect(d.dialogo).toHaveTextContent("As 3 parcelas de Fone, no total de R$ 100,00, serão excluídas, inclusive as de outros meses.");
});

test("sem compras parceladas, ensina a criar", async () => {
  backend.quando("GET /api/installment-plans", json(200, []));
  abrirPainel("/parcelamentos");

  expect(await screen.findByText("Nenhuma compra parcelada.")).toBeVisible();
  expect(await screen.findByRole("region", { name: "Lista de parcelamentos" })).toHaveTextContent(/Gastos/);
});

test("as moedas e a frase mostram quantas parcelas já entraram em fatura", async () => {
  fixarHoje("2027-03-10T12:00:00Z");
  abrirPainel("/parcelamentos");

  const item = await itemDe("Parcelamentos", "Fone");
  expect(item).toHaveTextContent("2 de 3 já entraram em fatura");
  expect([...item.querySelectorAll("[data-billed]")].map((moeda) => moeda.getAttribute("data-billed"))).toEqual(["true", "true", "false"]);
});
