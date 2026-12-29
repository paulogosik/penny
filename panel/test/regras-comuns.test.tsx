import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BackendFalso, arquivaveis, eco, erro, html, json, nunca, pendente, semRede, vazio } from "./support/backend";
import { cartoes, categoriaDeRenda, categorias, categoriasDeRenda, cartao, extrato, gasto, gastoFixo, meta, pagina, parcelamento, renda, rendaFixa, usuario } from "./support/dados";
import { type Dialogo, abrirDialogo, abrirPainel, apertarEsc, campoTelefone, deixarChegar, fixarHoje, passarTempo, pessoa, regiao, semDialogo, semSessao } from "./support/tela";

interface Recurso {
  nome: string;
  outro?: string;
  endereco: string;
  regiao: string;
  lista: string;
  dados: unknown;
  criar?: { botao: string; titulo: string; rota: string; aviso: string; preencher: (d: Dialogo) => Promise<void>; conferir: [string, string] };
  editar?: { botao: string; titulo: string; rota: string; aviso: string; corpo: unknown };
  excluir?: { botao: string; titulo: string; rota: string; aviso: string };
}

const RECURSOS: Recurso[] = [
  {
    nome: "gasto",
    endereco: "/gastos",
    regiao: "Gastos do mês",
    lista: "GET /api/expenses",
    dados: pagina([gasto("Feira")]),
    criar: {
      botao: "Novo gasto",
      titulo: "Novo gasto",
      rota: "POST /api/expenses",
      aviso: "Gasto criado.",
      preencher: async (d) => {
        await d.preencher("Descrição", "Padaria");
        await d.preencher("Valor", "10");
        await d.escolher("Categoria", "Mercado");
      },
      conferir: ["Descrição", "Padaria"],
    },
  },
  {
    nome: "compra parcelada",
    endereco: "/gastos",
    regiao: "Gastos do mês",
    lista: "GET /api/expenses",
    dados: pagina([gasto("Feira")]),
    criar: {
      botao: "Novo gasto",
      titulo: "Novo gasto",
      rota: "POST /api/installment-plans",
      aviso: "Parcelamento criado.",
      preencher: async (d) => {
        await d.preencher("Descrição", "Geladeira");
        await d.preencher("Valor", "1200");
        await d.escolher("Categoria", "Mercado");
        await d.escolher("Cartão", "Nubank");
        await d.preencher("Parcelas", "12");
      },
      conferir: ["Descrição", "Geladeira"],
    },
  },
  {
    nome: "fatura",
    endereco: "/cartoes/card-Nubank",
    regiao: "Fatura do mês",
    lista: "GET /api/credit-cards/card-Nubank/statements/2026-12",
    dados: extrato("Nubank", [gasto("Feira")]),
  },
  {
    nome: "renda",
    endereco: "/rendas",
    regiao: "Rendas do mês",
    lista: "GET /api/incomes",
    outro: "Bico",
    dados: [renda("Bico", { categoryId: "cr-Freelance", amount: 80 }), renda("Pagamento", { amount: 4321.09 })],
    criar: {
      botao: "Nova renda",
      titulo: "Nova renda",
      rota: "POST /api/incomes",
      aviso: "Renda criada.",
      preencher: async (d) => {
        await d.preencher("Descrição", "Bônus");
        await d.preencher("Valor", "10");
        await d.escolher("Categoria", "Salário");
      },
      conferir: ["Descrição", "Bônus"],
    },
    editar: {
      botao: "Editar Pagamento",
      titulo: "Editar renda",
      rota: "PUT /api/incomes/renda-Pagamento",
      aviso: "Renda atualizada.",
      corpo: { categoryId: "cr-Salário", amount: 4321.09, description: "Pagamento", receivedOn: "2026-12-05" },
    },
    excluir: { botao: "Excluir Pagamento", titulo: "Excluir renda?", rota: "DELETE /api/incomes/renda-Pagamento", aviso: "Renda excluída." },
  },
  {
    nome: "categoria de renda",
    endereco: "/categorias",
    regiao: "Lista de categorias de renda",
    lista: "GET /api/income-categories",
    outro: "Salário",
    dados: [categoriaDeRenda("Salário"), categoriaDeRenda("Freelance", { color: "#AA5522" })],
    criar: {
      botao: "Nova categoria de renda",
      titulo: "Nova categoria de renda",
      rota: "POST /api/income-categories",
      aviso: "Categoria de renda criada.",
      preencher: (d) => d.preencher("Nome", "Vendas"),
      conferir: ["Nome", "Vendas"],
    },
    editar: {
      botao: "Editar Freelance",
      titulo: "Editar categoria de renda",
      rota: "PUT /api/income-categories/cr-Freelance",
      aviso: "Categoria de renda atualizada.",
      corpo: { name: "Freelance", color: "#AA5522" },
    },
    excluir: {
      botao: "Excluir Freelance",
      titulo: "Excluir categoria de renda?",
      rota: "DELETE /api/income-categories/cr-Freelance",
      aviso: "Categoria de renda excluída.",
    },
  },
  {
    nome: "cartão",
    endereco: "/cartoes",
    regiao: "Lista de cartões",
    lista: "GET /api/credit-cards",
    outro: "Inter",
    dados: [cartao("Inter", { closingDay: 20, dueDay: 28 }), cartao("Nubank", { creditLimit: 5000.75 })],
    criar: {
      botao: "Novo cartão",
      titulo: "Novo cartão",
      rota: "POST /api/credit-cards",
      aviso: "Cartão criado.",
      preencher: async (d) => {
        await d.preencher("Nome", "C6");
        await d.preencher("Dia do fechamento", "5");
        await d.preencher("Dia do vencimento", "12");
      },
      conferir: ["Nome", "C6"],
    },
    editar: {
      botao: "Editar Nubank",
      titulo: "Editar cartão",
      rota: "PUT /api/credit-cards/card-Nubank",
      aviso: "Cartão atualizado.",
      corpo: { name: "Nubank", closingDay: 3, dueDay: 10, creditLimit: 5000.75 },
    },
    excluir: { botao: "Excluir Nubank", titulo: "Excluir cartão?", rota: "DELETE /api/credit-cards/card-Nubank", aviso: "Cartão excluído." },
  },
  {
    nome: "parcelamento",
    endereco: "/parcelamentos",
    regiao: "Lista de parcelamentos",
    lista: "GET /api/installment-plans",
    outro: "Fone",
    dados: [parcelamento("Fone", [50, 50]), parcelamento("Tênis", [100, 100])],
    excluir: {
      botao: "Excluir Tênis",
      titulo: "Excluir parcelamento?",
      rota: "DELETE /api/installment-plans/plano-Tenis",
      aviso: "Parcelamento excluído.",
    },
  },
  {
    nome: "gasto fixo",
    endereco: "/recorrentes",
    regiao: "Lista de gastos fixos",
    lista: "GET /api/recurring-expenses",
    outro: "Internet",
    dados: [gastoFixo("Internet"), gastoFixo("Aluguel", { amount: 1500.75, creditCardId: "card-Nubank", creditCardName: "Nubank", endsOn: "2027-12-31", active: false })],
    criar: {
      botao: "Novo gasto fixo",
      titulo: "Novo gasto fixo",
      rota: "POST /api/recurring-expenses",
      aviso: "Gasto fixo criado.",
      preencher: async (d) => {
        await d.preencher("Descrição", "Academia");
        await d.preencher("Valor", "99,90");
        await d.preencher("Dia do mês", "10");
        await d.escolher("Categoria", "Mercado");
      },
      conferir: ["Descrição", "Academia"],
    },
    editar: {
      botao: "Editar Aluguel",
      titulo: "Editar gasto fixo",
      rota: "PUT /api/recurring-expenses/gf-Aluguel",
      aviso: "Gasto fixo atualizado.",
      corpo: {
        categoryId: "cat-Mercado",
        creditCardId: "card-Nubank",
        description: "Aluguel",
        amount: 1500.75,
        dayOfMonth: 5,
        startsOn: "2026-01-01",
        endsOn: "2027-12-31",
        active: false,
      },
    },
    excluir: { botao: "Excluir Aluguel", titulo: "Excluir gasto fixo?", rota: "DELETE /api/recurring-expenses/gf-Aluguel", aviso: "Gasto fixo excluído." },
  },
  {
    nome: "renda fixa",
    endereco: "/recorrentes",
    regiao: "Lista de rendas fixas",
    lista: "GET /api/recurring-incomes",
    outro: "Bolsa",
    dados: [rendaFixa("Bolsa"), rendaFixa("Salário mensal", { amount: 4999.9, endsOn: "2027-06-30", active: false })],
    criar: {
      botao: "Nova renda fixa",
      titulo: "Nova renda fixa",
      rota: "POST /api/recurring-incomes",
      aviso: "Renda fixa criada.",
      preencher: async (d) => {
        await d.preencher("Descrição", "Aluguel da sala");
        await d.preencher("Valor", "800");
        await d.preencher("Dia do mês", "10");
        await d.escolher("Categoria", "Freelance");
      },
      conferir: ["Descrição", "Aluguel da sala"],
    },
    editar: {
      botao: "Editar Salário mensal",
      titulo: "Editar renda fixa",
      rota: "PUT /api/recurring-incomes/rf-Salariomensal",
      aviso: "Renda fixa atualizada.",
      corpo: { categoryId: "cr-Salário", description: "Salário mensal", amount: 4999.9, dayOfMonth: 5, startsOn: "2026-01-01", endsOn: "2027-06-30", active: false },
    },
    excluir: {
      botao: "Excluir Salário mensal",
      titulo: "Excluir renda fixa?",
      rota: "DELETE /api/recurring-incomes/rf-Salariomensal",
      aviso: "Renda fixa excluída.",
    },
  },
  {
    nome: "meta",
    endereco: "/metas",
    regiao: "Lista de metas",
    lista: "GET /api/goals",
    outro: "Carro",
    dados: [meta("Carro"), meta("Viagem", { targetAmount: 2000.4, savedAmount: 500.25, targetDate: "2027-12-31" })],
    criar: {
      botao: "Nova meta",
      titulo: "Nova meta",
      rota: "POST /api/goals",
      aviso: "Meta criada.",
      preencher: async (d) => {
        await d.preencher("Nome", "Reserva");
        await d.preencher("Valor da meta", "1000");
      },
      conferir: ["Nome", "Reserva"],
    },
    editar: {
      botao: "Editar Viagem",
      titulo: "Editar meta",
      rota: "PUT /api/goals/meta-Viagem",
      aviso: "Meta atualizada.",
      corpo: { name: "Viagem", targetAmount: 2000.4, savedAmount: 500.25, targetDate: "2027-12-31" },
    },
    excluir: { botao: "Excluir Viagem", titulo: "Excluir meta?", rota: "DELETE /api/goals/meta-Viagem", aviso: "Meta excluída." },
  },
];

const NAO_CONFIRMADO = "Não consegui confirmar se foi salvo. Feche e confira a lista antes de tentar de novo.";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  backend
    .quando("GET /api/me", json(200, usuario))
    .quando("GET /api/expense-categories", arquivaveis(categorias))
    .quando("GET /api/income-categories", arquivaveis(categoriasDeRenda))
    .quando("GET /api/credit-cards", arquivaveis(cartoes))
    .quando("GET /api/recurring-expenses", json(200, []))
    .quando("GET /api/recurring-incomes", json(200, []));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

function preparar(recurso: Recurso) {
  backend.quando(recurso.lista, json(200, recurso.dados));
  return pessoa();
}

describe.each(RECURSOS)("$nome", (recurso) => {
  test("mostra carregando, e em falha deixa tentar de novo", async () => {
    const espera = pendente(semRede());
    backend.quando(recurso.lista, espera.resposta, json(200, recurso.dados));
    const eu = pessoa();
    abrirPainel(recurso.endereco);
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(1));
    await waitFor(() => expect(screen.getAllByText("Carregando…")).toHaveLength(1));
    expect(screen.queryByRole("region", { name: recurso.regiao })).not.toBeInTheDocument();
    espera.liberar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    await eu.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await regiao(recurso.regiao)).toBeVisible();
  });

  test("401 ao listar leva ao login com aviso", async () => {
    backend.quando(recurso.lista, semSessao);
    abrirPainel(recurso.endereco);

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });
});

describe.each(RECURSOS.filter((r) => r.criar).map((r) => ({ ...r, acao: r.criar! })))("criar $nome", (recurso) => {
  const { acao } = recurso;

  async function preenchido() {
    const eu = preparar(recurso);
    abrirPainel(recurso.endereco);
    const d = await abrirDialogo(eu, acao.botao, acao.titulo);
    await acao.preencher(d);
    return { eu, d };
  }

  test("salva uma vez, recarrega e avisa", async () => {
    const espera = pendente(eco(201));
    const { eu, d } = await preenchido();
    backend.quando(acao.rota, espera.resposta);
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Salvar");

    expect(within(d.dialogo).getByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(within(d.dialogo).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await eu.type(d.campo(acao.conferir[0]), "{Enter}");
    apertarEsc(d.dialogo);
    expect(screen.getByRole("dialog", { name: acao.titulo })).toBeVisible();
    espera.liberar();

    expect(await screen.findByText(acao.aviso)).toHaveAttribute("role", "status");
    await semDialogo();
    expect(backend.para(acao.rota)).toHaveLength(1);
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
  });

  test.each([
    ["sem rede", semRede()],
    ["proxy sem backend", html(502)],
  ])("%s: avisa que pode ter salvado, mantém o que foi digitado, e fechar recarrega", async (_caso, falha) => {
    const { d } = await preenchido();
    backend.quando(acao.rota, falha);
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(NAO_CONFIRMADO);
    expect(d.campo(acao.conferir[0])).toHaveValue(acao.conferir[1]);
    await d.apertar("Cancelar");

    await semDialogo();
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
    expect(backend.para(acao.rota)).toHaveLength(1);
  });

  test("tempo esgotado também avisa que pode ter salvado", async () => {
    const { d } = await preenchido();
    backend.quando(acao.rota, nunca());
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.now() });
    await d.apertar("Salvar");
    await passarTempo(31_000);

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(NAO_CONFIRMADO);
    expect(backend.para(acao.rota)).toHaveLength(1);
  });

  test("recusa do backend mostra a mensagem dele", async () => {
    const { d } = await preenchido();
    backend.quando(acao.rota, erro(422, "QUALQUER", "Mensagem do backend."));
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent(/^Mensagem do backend\.$/);
    expect(d.campo(acao.conferir[0])).toHaveValue(acao.conferir[1]);
  });

  test("cancelar não chama nada, e abrir de novo começa limpo", async () => {
    const { eu, d } = await preenchido();
    const antes = backend.chamadas.length;
    await d.apertar("Cancelar");
    await semDialogo();
    await deixarChegar();
    expect(backend.chamadas).toHaveLength(antes);

    const outro = await abrirDialogo(eu, acao.botao, acao.titulo);
    expect(outro.campo(acao.conferir[0])).toHaveValue("");
  });

  test("sessão vencida leva ao login", async () => {
    const { d } = await preenchido();
    backend.quando(acao.rota, semSessao);
    await d.apertar("Salvar");

    expect(await campoTelefone()).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

async function abrirDepoisDoOutro(recurso: Recurso, acao: { botao: string; titulo: string }) {
  const eu = preparar(recurso);
  abrirPainel(recurso.endereco);
  const outro = await abrirDialogo(eu, `${acao.botao.split(" ")[0]} ${recurso.outro}`, acao.titulo);
  await outro.apertar("Cancelar");
  await semDialogo();
  return abrirDialogo(eu, acao.botao, acao.titulo);
}

describe.each(RECURSOS.filter((r) => r.editar).map((r) => ({ ...r, acao: r.editar! })))("editar $nome", (recurso) => {
  const { acao } = recurso;
  const aberto = () => abrirDepoisDoOutro(recurso, acao);

  test("salvar sem mexer manda tudo como estava", async () => {
    const d = await aberto();
    backend.quando(acao.rota, eco(200));
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Salvar");

    expect(await screen.findByText(acao.aviso)).toHaveAttribute("role", "status");
    expect(backend.para(acao.rota).map((c) => c.corpo)).toEqual([acao.corpo]);
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
  });

  test("falha de rede usa a mensagem normal, e fechar recarrega", async () => {
    const d = await aberto();
    backend.quando(acao.rota, semRede());
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Salvar");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    await d.apertar("Cancelar");
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
  });

  test("cancelar não recarrega", async () => {
    const d = await aberto();
    const antes = backend.chamadas.length;
    await d.apertar("Cancelar");
    await semDialogo();
    await deixarChegar();
    expect(backend.chamadas).toHaveLength(antes);
  });

  test("sessão vencida leva ao login", async () => {
    const d = await aberto();
    backend.quando(acao.rota, semSessao);
    await d.apertar("Salvar");

    expect(await campoTelefone()).toBeVisible();
  });
});

describe.each(RECURSOS.filter((r) => r.excluir).map((r) => ({ ...r, acao: r.excluir! })))("excluir $nome", (recurso) => {
  const { acao } = recurso;
  const aberto = () => abrirDepoisDoOutro(recurso, acao);

  test.each([
    ["sucesso", vazio()],
    ["já excluído em outra aba", erro(404, "QUALQUER_NOT_FOUND", "Não encontrado.")],
  ])("%s: recarrega, avisa e leva o foco ao aviso", async (_caso, resposta) => {
    const d = await aberto();
    expect(backend.para(acao.rota)).toHaveLength(0);
    backend.quando(acao.rota, resposta);
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Excluir");

    const aviso = await screen.findByText(acao.aviso);
    expect(aviso).toHaveFocus();
    expect(backend.chamadas.filter((c) => c.metodo === "DELETE")).toHaveLength(1);
    expect(backend.para(acao.rota)).toHaveLength(1);
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
  });

  test("falha mantém o diálogo, e fechar recarrega", async () => {
    const d = await aberto();
    backend.quando(acao.rota, semRede());
    const antes = backend.para(recurso.lista).length;
    await d.apertar("Excluir");

    expect(await within(d.dialogo).findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    await d.apertar("Cancelar");
    await waitFor(() => expect(backend.para(recurso.lista)).toHaveLength(antes + 1));
  });

  test("durante a chamada não dá para repetir nem fechar", async () => {
    const d = await aberto();
    backend.quando(acao.rota, nunca());
    await d.apertar("Excluir");

    expect(within(d.dialogo).getByRole("button", { name: "Excluindo…" })).toBeDisabled();
    apertarEsc(d.dialogo);
    expect(screen.getByRole("dialog", { name: acao.titulo })).toBeVisible();
  });

  test("sessão vencida leva ao login", async () => {
    const d = await aberto();
    backend.quando(acao.rota, semSessao);
    await d.apertar("Excluir");

    expect(await campoTelefone()).toBeVisible();
  });
});

describe.each([
  ["/rendas", "GET /api/income-categories", "Rendas do mês"],
  ["/recorrentes", "GET /api/expense-categories", "Lista de gastos fixos"],
  ["/recorrentes", "GET /api/credit-cards", "Lista de gastos fixos"],
  ["/recorrentes", "GET /api/income-categories", "Lista de rendas fixas"],
])("%s, quando as opções do formulário (%s) não carregam", (endereco, rota, nome) => {
  beforeEach(() => {
    backend.quando("GET /api/incomes", json(200, [])).quando("GET /api/recurring-expenses", json(200, [])).quando("GET /api/recurring-incomes", json(200, []));
  });

  test("a seção mostra a falha, e tentar de novo resolve", async () => {
    backend.quando(rota, semRede(), arquivaveis([]));
    const eu = pessoa();
    abrirPainel(endereco);

    expect(await screen.findByRole("alert")).toHaveTextContent("Não consegui falar com o servidor.");
    expect(screen.queryByRole("region", { name: nome })).not.toBeInTheDocument();
    await eu.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await regiao(nome)).toBeVisible();
  });

  test("401 leva ao login", async () => {
    backend.quando(rota, semSessao);
    abrirPainel(endereco);

    expect(await campoTelefone()).toBeVisible();
    expect(screen.getByText("Sua sessão terminou. Entre de novo.")).toBeVisible();
  });
});
