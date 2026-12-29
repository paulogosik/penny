import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, eco, erro, json } from "./support/backend";
import { gasto, pagina, usuario } from "./support/dados";
import { type Dialogo, abrirDialogo, abrirPainel, fixarHoje, linhaDe, pessoa, prepararGastos, semDialogo } from "./support/tela";

const GASTO = "POST /api/expenses";
const PLANO = "POST /api/installment-plans";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  prepararGastos(backend)
    .quando("GET /api/expenses", json(200, pagina([gasto("Feira")])))
    .quando(GASTO, eco(201, gasto("Padaria")))
    .quando(PLANO, eco(201));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

async function novo(endereco = "/gastos") {
  const eu = pessoa();
  abrirPainel(endereco);
  return abrirDialogo(eu, "Novo gasto", "Novo gasto");
}

async function basico(d: Dialogo) {
  await d.preencher("Descrição", "  Padaria ");
  await d.preencher("Valor", "1.234,56");
  await d.escolher("Categoria", "Transporte");
}

const recusa = async (d: Dialogo, campo: string, mensagem: string) => {
  await d.apertar("Salvar");
  expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(mensagem);
  expect(d.campo(campo)).toBeInvalid();
  expect(d.campo(campo)).toHaveFocus();
  expect(backend.chamadas.filter((c) => c.metodo === "POST")).toHaveLength(0);
};

test("abre com hoje, sem categoria escolhida, sem cartão e em uma parcela", async () => {
  const d = await novo();

  expect(d.campo("Descrição")).toHaveValue("");
  expect(d.campo("Valor")).toHaveValue("");
  expect(d.campo("Data")).toHaveValue("2026-12-15");
  expect(d.campo("Categoria")).toHaveValue("");
  expect(d.opcoes("Categoria")).toEqual(["Escolha uma categoria", "Mercado", "Outros", "Transporte"]);
  expect(d.opcoes("Cartão")).toEqual(["Sem cartão", "Inter", "Nubank"]);
  expect(d.campo("Parcelas")).toHaveValue("1");
  expect(d.dialogo).toHaveTextContent("Em compra parcelada, o valor é o total.");
});

test("os campos abrem o teclado certo no celular", async () => {
  const d = await novo();

  expect(d.campo("Valor")).toHaveAttribute("inputmode", "decimal");
  expect(d.campo("Parcelas")).toHaveAttribute("inputmode", "numeric");
  expect(d.campo("Data")).toHaveAttribute("type", "date");
});

test("hoje é o dia no fuso da pessoa", async () => {
  fixarHoje("2026-12-31T20:00:00Z");
  backend.quando("GET /api/me", json(200, { ...usuario, timezone: "Asia/Tokyo" }));
  const d = await novo();

  expect(d.campo("Data")).toHaveValue("2027-01-01");
});

test("à vista cria um gasto comum", async () => {
  const d = await novo();
  await basico(d);
  d.data("Data", "2026-12-10");
  await d.apertar("Salvar");

  await semDialogo();
  expect(backend.chamadas.filter((c) => c.metodo === "POST").map((c) => [c.caminho, c.corpo])).toEqual([
    ["/api/expenses", { categoryId: "cat-Transporte", amount: 1234.56, description: "Padaria", occurredOn: "2026-12-10", creditCardId: null }],
  ]);
  expect(screen.getByRole("status")).toHaveTextContent(/^Gasto criado\.$/);
});

test("no cartão em uma parcela continua sendo um gasto comum", async () => {
  const d = await novo();
  await basico(d);
  await d.escolher("Cartão", "Nubank");
  await d.apertar("Salvar");

  await semDialogo();
  expect(backend.para(PLANO)).toHaveLength(0);
  expect(backend.para(GASTO)[0]?.corpo).toMatchObject({ creditCardId: "card-Nubank" });
});

test("em mais de uma parcela cria o parcelamento com o valor total", async () => {
  const d = await novo();
  await basico(d);
  await d.escolher("Cartão", "Nubank");
  await d.preencher("Parcelas", "6");
  await d.apertar("Salvar");

  await semDialogo();
  expect(backend.chamadas.filter((c) => c.metodo === "POST").map((c) => [c.caminho, c.corpo])).toEqual([
    [
      "/api/installment-plans",
      {
        creditCardId: "card-Nubank",
        categoryId: "cat-Transporte",
        description: "Padaria",
        totalAmount: 1234.56,
        installmentsCount: 6,
        purchasedOn: "2026-12-15",
      },
    ],
  ]);
  expect(screen.getByRole("status")).toHaveTextContent(/^Parcelamento criado\.$/);
});

test.each([
  ["1", "Gasto criado. Ele aparece em novembro de 2026."],
  ["3", "Parcelamento criado. Ele começa em novembro de 2026."],
])("com data de outro mês e %s parcela(s), diz onde encontrar", async (parcelas, mensagem) => {
  const d = await novo();
  await basico(d);
  await d.escolher("Cartão", "Nubank");
  await d.preencher("Parcelas", parcelas);
  d.data("Data", "2026-11-30");
  await d.apertar("Salvar");

  expect(await screen.findByText(mensagem)).toBeVisible();
});

test("o mês comparado é o da tela, não o atual", async () => {
  const d = await novo("/gastos?mes=2026-10");
  await basico(d);
  d.data("Data", "2026-10-02");
  await d.apertar("Salvar");

  await semDialogo();
  expect(screen.getByRole("status")).toHaveTextContent(/^Gasto criado\.$/);
});

describe("validação", () => {
  test.each(["", "0", "100", "abc", "1,5", "2.5", "-2"])("parcelas %j são recusadas", async (valor) => {
    const d = await novo();
    await basico(d);
    await d.escolher("Cartão", "Nubank");
    await d.preencher("Parcelas", valor);

    await recusa(d, "Parcelas", "Digite de 1 a 99 parcelas.");
  });

  test("99 parcelas é o máximo aceito", async () => {
    const d = await novo();
    await basico(d);
    await d.escolher("Cartão", "Nubank");
    await d.preencher("Parcelas", "99");
    await d.apertar("Salvar");

    await semDialogo();
    expect(backend.para(PLANO)[0]?.corpo).toMatchObject({ installmentsCount: 99 });
  });

  test("parcelada sem cartão é recusada", async () => {
    const d = await novo();
    await basico(d);
    await d.preencher("Parcelas", "2");

    await recusa(d, "Cartão", "Compra parcelada precisa de um cartão.");
  });

  test("sem categoria é recusada", async () => {
    const d = await novo();
    await d.preencher("Descrição", "Padaria");
    await d.preencher("Valor", "10");

    await recusa(d, "Categoria", "Escolha uma categoria.");
  });

  test.each([
    ["Descrição", "   ", "Digite uma descrição."],
    ["Valor", "0", "Digite um valor como 45,90."],
    ["Valor", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j é recusado", async (campo, valor, mensagem) => {
    const d = await novo();
    await basico(d);
    await d.preencher(campo, valor);

    await recusa(d, campo, mensagem);
  });

  test("sem data é recusada", async () => {
    const d = await novo();
    await basico(d);
    d.data("Data", "");

    await recusa(d, "Data", "Escolha uma data.");
  });
});

test("parcela pequena demais mostra a mensagem do backend", async () => {
  backend.quando(PLANO, erro(422, "INSTALLMENT_TOO_SMALL", "O valor é pequeno demais para ser dividido em 99 parcelas."));
  const d = await novo();
  await basico(d);
  await d.preencher("Valor", "0,50");
  await d.escolher("Cartão", "Nubank");
  await d.preencher("Parcelas", "99");
  await d.apertar("Salvar");

  expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("pequeno demais");
});

test("dá para criar com o mês vazio, e o gasto aparece", async () => {
  backend.quando("GET /api/expenses", json(200, pagina([])), json(200, pagina([gasto("Padaria")])));
  const d = await novo();
  await basico(d);
  await d.apertar("Salvar");

  expect(await linhaDe("Padaria")).toBeVisible();
});
