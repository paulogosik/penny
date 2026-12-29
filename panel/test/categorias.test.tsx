import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BackendFalso, erro, json, nunca, pendente, semRede, vazio } from "./support/backend";
import { categoriaCadastrada, usuario } from "./support/dados";
import { abrirPainel, apertarEsc, botao, campoTelefone, pessoa, semSessao } from "./support/tela";

const LISTA = "GET /api/expense-categories";
const mercado = categoriaCadastrada("Mercado", { color: "#22AA55", monthlyBudget: 1000 });
const outros = categoriaCadastrada("Outros", { fallback: true });
const pets = categoriaCadastrada("Pets");

let backend: BackendFalso;

beforeEach(() => {
  backend = new BackendFalso().instalar();
  backend.quando("GET /api/me", json(200, usuario)).quando("GET /api/income-categories", json(200, [])).quando(LISTA, json(200, [mercado, outros, pets]));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const itens = async () => within(await screen.findByRole("list", { name: "Categorias" })).getAllByRole("listitem");
const item = async (nome: string) => (await itens()).find((i) => i.textContent?.startsWith(nome))!;
const semDialogo = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

async function abrirDialogo(nomeBotao: string, titulo: string) {
  const eu = pessoa();
  abrirPainel("/categorias");
  await itens();
  await eu.click(botao(nomeBotao));
  const dialogo = await screen.findByRole("dialog", { name: titulo });
  const campo = (nome: string) => within(dialogo).getByLabelText<HTMLInputElement>(nome);
  const preencher = async (nome: string, valor: string) => {
    await eu.clear(campo(nome));
    if (valor) {
      await eu.type(campo(nome), valor);
    }
  };
  const apertar = (nome: string) => eu.click(within(dialogo).getByRole("button", { name: nome }));
  return { eu, dialogo, campo, preencher, apertar };
}

describe("lista", () => {
  test("mostra as ativas com o orçamento", async () => {
    abrirPainel("/categorias");

    expect(await itens()).toHaveLength(3);
    expect(await item("Mercado")).toHaveTextContent("R$ 1.000,00 por mês");
    expect(await item("Pets")).toHaveTextContent("Sem orçamento");
    expect(backend.para(LISTA).map((c) => c.parametros.get("includeArchived"))).not.toContain("true");
  });

  test("orçamento de zero reais não é o mesmo que sem orçamento", async () => {
    backend.quando(LISTA, json(200, [categoriaCadastrada("Lazer", { monthlyBudget: 0 })]));
    abrirPainel("/categorias");

    expect(await item("Lazer")).toHaveTextContent("R$ 0,00 por mês");
  });

  test("a categoria de reserva pode ser editada, mas não excluída", async () => {
    abrirPainel("/categorias");

    expect(within(await item("Outros")).getByRole("button", { name: "Editar Outros" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Excluir Outros" })).not.toBeInTheDocument();
    expect(await item("Outros")).toHaveTextContent("Usada quando nenhuma outra serve");
    expect(await item("Pets")).not.toHaveTextContent("Usada quando");
    expect(within(await item("Pets")).getByRole("button", { name: "Excluir Pets" })).toBeEnabled();
  });

  test("na primeira carga aparece o carregando", async () => {
    backend.quando(LISTA, nunca());
    abrirPainel("/categorias");

    await waitFor(() => expect(backend.para(LISTA)).toHaveLength(1));
    await waitFor(() => expect(screen.getAllByText("Carregando…")).toHaveLength(1));
    expect(screen.queryByRole("region", { name: "Lista de categorias" })).not.toBeInTheDocument();
  });

  test("falha mostra o erro e deixa tentar de novo", async () => {
    backend.quando(LISTA, semRede(), json(200, [mercado]));
    const eu = pessoa();
    abrirPainel("/categorias");

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    await eu.click(botao("Tentar de novo"));

    expect(await item("Mercado")).toBeVisible();
  });

  test("nome com HTML aparece como texto", async () => {
    const nome = '<img src="x" onerror="alert(1)">';
    backend.quando(LISTA, json(200, [categoriaCadastrada(nome)]));
    abrirPainel("/categorias");

    expect(await item(nome)).toBeVisible();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});

describe("criar", () => {
  test("cria com orçamento, recarrega e avisa", async () => {
    const { campo, preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    expect(campo("Nome")).toHaveValue("");
    expect(campo("Nome")).toHaveAttribute("maxlength", "50");
    expect(campo("Orçamento por mês")).toHaveValue("");
    const viagem = categoriaCadastrada("Viagem", { monthlyBudget: 1500.5 });
    backend.quando("POST /api/expense-categories", json(201, viagem)).quando(LISTA, json(200, [mercado, outros, pets, viagem]));

    await preencher("Nome", "  Viagem ");
    await preencher("Orçamento por mês", "1.500,50");
    await apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/expense-categories").map((c) => c.corpo)).toEqual([{ name: "Viagem", color: null, monthlyBudget: 1500.5 }]);
    await waitFor(async () => expect(await item("Viagem")).toHaveTextContent("R$ 1.500,50 por mês"));
    expect(screen.getByText("Categoria criada.")).toHaveAttribute("role", "status");
  });

  test("depois de abrir uma edição, a nova categoria começa vazia e sem a cor da outra", async () => {
    const { eu, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    await apertar("Cancelar");
    await semDialogo();

    await eu.click(botao("Nova categoria"));
    const dialogo = await screen.findByRole("dialog", { name: "Nova categoria" });
    expect(within(dialogo).getByLabelText("Nome")).toHaveValue("");
    expect(within(dialogo).getByLabelText("Orçamento por mês")).toHaveValue("");
    backend.quando("POST /api/expense-categories", json(201, pets));
    await eu.type(within(dialogo).getByLabelText("Nome"), "Viagem");
    await eu.click(within(dialogo).getByRole("button", { name: "Salvar" }));

    await semDialogo();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET").map((c) => [c.metodo, c.corpo])).toEqual([
      ["POST", { name: "Viagem", color: null, monthlyBudget: null }],
    ]);
  });

  test("sessão vencida ao criar leva ao login", async () => {
    const { preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    backend.quando("POST /api/expense-categories", semSessao);
    await preencher("Nome", "Viagem");
    await apertar("Salvar");

    expect(await campoTelefone()).toBeVisible();
  });

  test.each([
    ["vazio", "", null],
    ["zero", "0", 0],
  ])("orçamento %s", async (_caso, digitado, enviado) => {
    const { preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    backend.quando("POST /api/expense-categories", json(201, pets));

    await preencher("Nome", "Viagem");
    await preencher("Orçamento por mês", digitado);
    await apertar("Salvar");

    await semDialogo();
    expect(backend.para("POST /api/expense-categories")[0]?.corpo).toEqual({ name: "Viagem", color: null, monthlyBudget: enviado });
  });

  test.each([
    ["Nome", "", "Digite um nome."],
    ["Nome", "   ", "Digite um nome."],
    ["Orçamento por mês", "abc", "Digite um valor como 500,00 ou deixe vazio."],
    ["Orçamento por mês", "-1", "Digite um valor como 500,00 ou deixe vazio."],
    ["Orçamento por mês", "10.000.000.000", "Esse valor é alto demais."],
  ])("%s = %j não vai ao backend", async (nome, valor, mensagem) => {
    const { dialogo, campo, preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    await preencher("Nome", "Viagem");
    await preencher(nome, valor);
    await apertar("Salvar");

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(mensagem);
    expect(campo(nome)).toBeInvalid();
    expect(backend.para("POST /api/expense-categories")).toHaveLength(0);
  });

  test("nome repetido avisa e mantém o que foi digitado", async () => {
    const { dialogo, campo, preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    backend.quando("POST /api/expense-categories", erro(409, "CATEGORY_NAME_TAKEN", "Já existe uma categoria com esse nome."));
    await preencher("Nome", "mercado");
    await preencher("Orçamento por mês", "50");
    await apertar("Salvar");

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Já existe uma categoria com esse nome.");
    expect(campo("Nome")).toHaveValue("mercado");
    expect(campo("Orçamento por mês")).toHaveValue("50");
    expect(within(dialogo).getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  test("durante o salvamento não dá para repetir nem fechar", async () => {
    const espera = pendente(json(201, pets));
    const { eu, dialogo, campo, preencher, apertar } = await abrirDialogo("Nova categoria", "Nova categoria");
    backend.quando("POST /api/expense-categories", espera.resposta);
    await preencher("Nome", "Viagem");
    await apertar("Salvar");

    expect(within(dialogo).getByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await eu.type(campo("Nome"), "{Enter}");
    apertarEsc(dialogo);
    expect(screen.getByRole("dialog", { name: "Nova categoria" })).toBeVisible();
    espera.liberar();

    await semDialogo();
    expect(backend.para("POST /api/expense-categories")).toHaveLength(1);
  });
});

describe("editar", () => {
  const ROTA = "PUT /api/expense-categories/cat-Mercado";

  test("abre preenchido e mantém a cor ao salvar", async () => {
    const { campo, preencher, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    expect(campo("Nome")).toHaveValue("Mercado");
    expect(campo("Orçamento por mês")).toHaveValue("1.000,00");
    backend.quando(ROTA, json(200, mercado));

    await preencher("Nome", "Supermercado");
    await apertar("Salvar");

    expect(await screen.findByText("Categoria atualizada.")).toBeVisible();
    expect(backend.para(ROTA).map((c) => c.corpo)).toEqual([{ name: "Supermercado", color: "#22AA55", monthlyBudget: 1000 }]);
    expect(backend.para(LISTA)).toHaveLength(2);
  });

  test.each([
    ["zero", 0, "0,00"],
    ["vazio", null, ""],
  ])("mudar só o nome mantém o orçamento %s", async (_caso, orcamento, naTela) => {
    backend.quando(LISTA, json(200, [{ ...mercado, monthlyBudget: orcamento }])).quando(ROTA, json(200, mercado));
    const { campo, preencher, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    expect(campo("Orçamento por mês")).toHaveValue(naTela);
    await preencher("Nome", "Supermercado");
    await apertar("Salvar");

    await semDialogo();
    expect(backend.para(ROTA)[0]?.corpo).toEqual({ name: "Supermercado", color: "#22AA55", monthlyBudget: orcamento });
  });

  test("apagar o orçamento manda null", async () => {
    const { preencher, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    backend.quando(ROTA, json(200, mercado));

    await preencher("Orçamento por mês", "");
    await apertar("Salvar");

    await semDialogo();
    expect(backend.para(ROTA)[0]?.corpo).toEqual({ name: "Mercado", color: "#22AA55", monthlyBudget: null });
  });

  test("falha mantém aberto, e fechar recarrega", async () => {
    const { dialogo, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    backend.quando(ROTA, semRede());
    await apertar("Salvar");
    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");

    await apertar("Cancelar");

    await waitFor(() => expect(backend.para(LISTA)).toHaveLength(2));
  });

  test("cancelar não chama nada nem recarrega", async () => {
    const { preencher, apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    await preencher("Nome", "Outra");
    await apertar("Cancelar");

    await semDialogo();
    expect(backend.chamadas.filter((c) => c.metodo !== "GET")).toHaveLength(0);
    expect(backend.para(LISTA)).toHaveLength(1);
  });

  test("sessão vencida ao salvar leva ao login", async () => {
    const { apertar } = await abrirDialogo("Editar Mercado", "Editar categoria");
    backend.quando(ROTA, semSessao);
    await apertar("Salvar");

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });
});

describe("excluir", () => {
  const ROTA = "DELETE /api/expense-categories/cat-Pets";

  test.each([
    ["sucesso", vazio()],
    ["já excluída em outra aba", erro(404, "CATEGORY_NOT_FOUND", "Categoria não encontrada.")],
  ])("avisa sobre os gastos já lançados, exclui e recarrega (%s)", async (_caso, resposta) => {
    const { dialogo, apertar } = await abrirDialogo("Excluir Pets", "Excluir categoria?");
    expect(dialogo).toHaveTextContent("Pets");
    expect(dialogo).toHaveTextContent("Os gastos já lançados continuam com ela.");
    expect(backend.para(ROTA)).toHaveLength(0);
    backend.quando(ROTA, resposta).quando(LISTA, json(200, [mercado, outros]));

    await apertar("Excluir");

    const aviso = await screen.findByText("Categoria excluída.");
    expect(aviso).toHaveFocus();
    await waitFor(async () => expect(await itens()).toHaveLength(2));
    expect(backend.para(ROTA)).toHaveLength(1);
  });

  test("sessão vencida ao excluir leva ao login", async () => {
    const { apertar } = await abrirDialogo("Excluir Pets", "Excluir categoria?");
    backend.quando(ROTA, semSessao);
    await apertar("Excluir");

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });

  test("falha mantém o diálogo aberto, e fechar recarrega", async () => {
    const { dialogo, apertar } = await abrirDialogo("Excluir Pets", "Excluir categoria?");
    backend.quando(ROTA, erro(500, "INTERNAL_ERROR", "Algo deu errado do nosso lado."));
    await apertar("Excluir");

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Algo deu errado do nosso lado.");
    expect(await item("Pets")).toBeInTheDocument();
    await apertar("Cancelar");
    await waitFor(() => expect(backend.para(LISTA)).toHaveLength(2));
  });

  test("cancelar não exclui", async () => {
    const { apertar } = await abrirDialogo("Excluir Pets", "Excluir categoria?");
    await apertar("Cancelar");

    await semDialogo();
    expect(backend.para(ROTA)).toHaveLength(0);
  });
});
