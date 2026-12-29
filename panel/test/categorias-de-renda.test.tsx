import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { BackendFalso, arquivaveis, erro, json, semRede } from "./support/backend";
import { categoriaCadastrada, categoriaDeRenda, usuario } from "./support/dados";
import { abrirDialogo, abrirPainel, itemDe, pessoa, semDialogo } from "./support/tela";

const GASTO = "GET /api/expense-categories";
const RENDA = "GET /api/income-categories";

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
  backend
    .quando("GET /api/me", json(200, usuario))
    .quando(GASTO, json(200, [categoriaCadastrada("Mercado")]))
    .quando(RENDA, arquivaveis([categoriaDeRenda("Antiga", { archived: true }), categoriaDeRenda("Freelance", { color: "#AA5522" }), categoriaDeRenda("Salário")]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

test("as duas listas aparecem separadas, com títulos próprios", async () => {
  abrirPainel("/categorias");

  expect(await itemDe("Categorias", "Mercado")).toBeVisible();
  expect(await itemDe("Categorias de renda", "Salário")).toBeVisible();
  expect(within(screen.getByRole("list", { name: "Categorias" })).queryByText("Salário")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Categorias de renda" })).toBeVisible();
  expect(screen.queryByText("Antiga")).not.toBeInTheDocument();
});

test.each([
  ["gasto", GASTO, "Categorias de renda", "Salário"],
  ["renda", RENDA, "Categorias", "Mercado"],
])("se a lista de %s falhar, a outra continua", async (_caso, rota, lista, item) => {
  backend.quando(rota, semRede());
  abrirPainel("/categorias");

  expect(await itemDe(lista, item)).toBeVisible();
  expect(await screen.findByRole("alert")).toBeVisible();
});

test("cria só com nome, sem falar em orçamento", async () => {
  backend.quando("POST /api/income-categories", json(201, categoriaDeRenda("Vendas")));
  const eu = pessoa();
  abrirPainel("/categorias");
  const d = await abrirDialogo(eu, "Nova categoria de renda", "Nova categoria de renda");
  expect(within(d.dialogo).queryByLabelText("Orçamento por mês")).not.toBeInTheDocument();
  expect(d.campo("Nome")).toHaveAttribute("maxlength", "50");
  await d.preencher("Nome", " Vendas ");
  await d.apertar("Salvar");

  await semDialogo();
  expect(backend.para("POST /api/income-categories").map((c) => c.corpo)).toEqual([{ name: "Vendas", color: null }]);
  expect(backend.para("POST /api/expense-categories")).toHaveLength(0);
  expect(backend.para(GASTO)).toHaveLength(1);
});

test("nome vazio e repetido são recusados com mensagem", async () => {
  backend.quando("POST /api/income-categories", erro(409, "CATEGORY_NAME_TAKEN", "Já existe uma categoria com esse nome."));
  const eu = pessoa();
  abrirPainel("/categorias");
  const d = await abrirDialogo(eu, "Nova categoria de renda", "Nova categoria de renda");
  await d.apertar("Salvar");
  expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Digite um nome.");
  expect(d.campo("Nome")).toHaveFocus();
  expect(backend.para("POST /api/income-categories")).toHaveLength(0);

  await d.preencher("Nome", "Salário");
  await d.apertar("Salvar");
  expect(await within(d.dialogo).findByText("Já existe uma categoria com esse nome.")).toBeVisible();
});

test("excluir avisa sobre as rendas já lançadas", async () => {
  const eu = pessoa();
  abrirPainel("/categorias");
  const d = await abrirDialogo(eu, "Excluir Freelance", "Excluir categoria de renda?");
  expect(d.dialogo).toHaveTextContent("Freelance");
  expect(d.dialogo).toHaveTextContent("As rendas já lançadas continuam com ela.");
});
