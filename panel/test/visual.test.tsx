import { act, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { onCoin } from "../src/lib/reactions";
import { BackendFalso, eco, json } from "./support/backend";
import { categoria, dezembro, gasto, pagina } from "./support/dados";
import { abrirPainel, endereco, fixarHoje, parametro, pessoa, prepararGastos, regiaoDados } from "./support/tela";

let backend: BackendFalso;

beforeEach(() => {
  fixarHoje("2026-12-15T12:00:00Z");
  backend = new BackendFalso().instalar();
  prepararGastos(backend)
    .quando("GET /api/dashboard", json(200, dezembro))
    .quando("GET /api/expenses", json(200, pagina([gasto("Feira")])))
    .quando("GET /api/income-categories", json(200, []));
});

afterEach(() => {
  expect(backend.inesperadas).toEqual([]);
});

const texto = (elemento: HTMLElement) => elemento.textContent?.replace(/\u00a0/g, " ") ?? "";

describe("visor do resumo", () => {
  test("o Penny diz o motivo da preocupação", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, byCategory: [categoria("Lazer", 50, 40, 125)] }));
    abrirPainel();

    expect(await regiaoDados()).toHaveTextContent("Lazer passou do orçamento.");
  });

  test("o valor grande é lido inteiro e uma vez só", async () => {
    abrirPainel();

    const gastos = within(await regiaoDados()).getByRole("group", { name: "Gastos" });
    expect(texto(gastos).match(/1\.250,50/g)).toHaveLength(1);
    expect(texto(gastos)).toContain("R$ 1.250,50");
  });

  test("a comparação com o mês passado aparece por extenso", async () => {
    abrirPainel();

    const gastos = within(await regiaoDados()).getByRole("group", { name: "Gastos" });
    expect(texto(gastos)).toContain("R$ 250,50 a mais que no mesmo dia de novembro");
  });

  test("sem renda registrada, o aviso do saldo não contradiz o Penny", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, totalIncome: 0, totalExpenses: 500, balance: -500, byCategory: [] }));
    abrirPainel();

    const dados = await regiaoDados();
    expect(dados).toHaveTextContent("Tudo sob controle.");
    expect(dados).not.toHaveTextContent("gastou mais do que recebeu");
    expect(within(dados).getByRole("group", { name: "Saldo" })).toHaveTextContent("Nenhuma renda registrada");
  });
});

describe("legenda do gráfico", () => {
  const item = (dados: HTMLElement, nome: string) => within(dados).queryByText(nome, { selector: "span" });

  test("no mês atual, os dois meses aparecem como linha cheia", async () => {
    abrirPainel();

    const dados = await regiaoDados();
    expect(item(dados, "dezembro")).toHaveAttribute("data-line", "solid");
    expect(item(dados, "novembro")).toHaveAttribute("data-line", "solid");
  });

  test("em mês futuro, a linha é pontilhada como no gráfico", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, month: "2027-01", daily: [{ date: "2027-01-03", total: 200 }], previousDaily: dezembro.daily }));
    abrirPainel("/?mes=2027-01");

    const dados = await regiaoDados();
    expect(item(dados, "janeiro")).toHaveAttribute("data-line", "dotted");
    expect(item(dados, "dezembro")).toHaveAttribute("data-line", "solid");
  });

  test("mês passado sem gastos não tem linha, então não entra na legenda", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, previousDaily: [] }));
    abrirPainel();

    const dados = await regiaoDados();
    expect(item(dados, "dezembro")).toBeInTheDocument();
    expect(item(dados, "novembro")).not.toBeInTheDocument();
  });
});

describe("ordem dos quadros", () => {
  const titulos = (dados: HTMLElement) => within(dados).getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent);

  test("com orçamentos, eles ficam ao lado das faturas", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, byCategory: [categoria("Lazer", 50, 100, 50)] }));
    abrirPainel();

    expect(titulos(await regiaoDados())).toEqual(["Para onde foi", "Orçamentos", "Faturas", "Entrou e saiu"]);
  });

  test("sem orçamentos, o histórico ocupa o lugar deles", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, byCategory: [categoria("Lazer", 50)] }));
    abrirPainel();

    const dados = await regiaoDados();
    expect(titulos(dados)).toEqual(["Para onde foi", "Entrou e saiu", "Faturas"]);
    expect(within(dados).getAllByRole("list", { name: "Entrou e saiu" })).toHaveLength(1);
  });
});

describe("gráfico de ritmo", () => {
  const abrirGrafico = async () => {
    abrirPainel();
    return screen.findByRole("slider", { name: /^Gasto acumulado por dia\. R\$\s250,50 a mais/ });
  };

  test("as setas percorrem os dias e dizem os valores dos dois meses", async () => {
    const eu = pessoa();
    const grafico = await abrirGrafico();
    expect(grafico).toHaveAttribute("aria-valuemin", "1");
    expect(grafico).toHaveAttribute("aria-valuemax", "31");
    expect(grafico).toHaveAttribute("aria-valuenow", "15");

    act(() => grafico.focus());
    expect(texto(grafico)).toBe("");
    await eu.keyboard("{ArrowLeft>6/}");
    expect(grafico).toHaveAttribute("aria-valuenow", "9");
    expect(texto(grafico)).toBe("Até o dia 9R$ 400,00R$ 1.000,00 em novembro");
    expect(grafico.getAttribute("aria-valuetext")?.replace(/\u00a0/g, " ")).toBe("Até o dia 9, R$ 400,00. R$ 1.000,00 em novembro");
    await eu.keyboard("{ArrowRight}");
    expect(texto(grafico)).toContain("Até o dia 10R$ 1.250,50");
    await eu.keyboard("{ArrowLeft>3/}");
    expect(texto(grafico)).toBe("Até o dia 7R$ 400,00R$ 0,00 em novembro");

    act(() => grafico.blur());
    expect(texto(grafico)).toBe("");
  });

  test("não passa do primeiro nem do último dia, e tem atalho para as pontas", async () => {
    const eu = pessoa();
    const grafico = await abrirGrafico();

    act(() => grafico.focus());
    await eu.keyboard("{ArrowLeft>40/}");
    expect(grafico).toHaveAttribute("aria-valuenow", "1");
    await eu.keyboard("{ArrowRight>40/}");
    expect(grafico).toHaveAttribute("aria-valuenow", "31");
    await eu.keyboard("{Home}");
    expect(grafico).toHaveAttribute("aria-valuenow", "1");
    await eu.keyboard("{End}");
    expect(grafico).toHaveAttribute("aria-valuenow", "31");
  });

  test("não rouba o atalho de voltar do navegador", async () => {
    const grafico = await abrirGrafico();

    act(() => grafico.focus());
    expect(fireEvent.keyDown(grafico, { key: "ArrowLeft", altKey: true })).toBe(true);
    expect(fireEvent.keyDown(grafico, { key: "ArrowLeft", metaKey: true })).toBe(true);
    expect(texto(grafico)).toBe("");
  });

  test("no toque, um toque mostra o dia e ele continua na tela ao soltar", async () => {
    const grafico = await abrirGrafico();
    grafico.getBoundingClientRect = () => ({ left: 0, width: 300, top: 0, height: 100 }) as DOMRect;

    fireEvent.pointerDown(grafico, { pointerType: "touch", clientX: 0 });
    fireEvent.pointerUp(grafico, { pointerType: "touch", clientX: 0 });
    fireEvent.pointerLeave(grafico, { pointerType: "touch", clientX: 0 });
    expect(texto(grafico)).toContain("Até o dia 1R$");

    fireEvent.pointerMove(grafico, { pointerType: "mouse", clientX: 300 });
    expect(texto(grafico)).toContain("Até o dia 31R$");
    fireEvent.pointerLeave(grafico, { pointerType: "mouse", clientX: 300 });
    expect(texto(grafico)).toBe("");
  });
});

describe("cofre de moedas", () => {
  const primeiraMoeda = (dentroDe: HTMLElement) =>
    [...dentroDe.querySelectorAll<HTMLElement>('[aria-hidden="true"] *')].find((elemento) => elemento.style.getPropertyValue("--radius") !== "");

  test("clicar em uma moeda abre os gastos daquela categoria no mês", async () => {
    abrirPainel();
    const dados = await regiaoDados();
    const primeira = dezembro.byCategory[0]!;
    const moeda = primeiraMoeda(dados)!;

    moeda.setPointerCapture = () => {};
    fireEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(moeda, { clientX: 10, clientY: 10, pointerId: 1 });

    await waitFor(() => expect(window.location.pathname).toBe("/gastos"));
    expect(parametro("mes")).toBe("2026-12");
    expect(parametro("categoria")).toBe(primeira.categoryId);
    expect(await screen.findByRole("table", { name: "Gastos" })).toBeVisible();
  });

  test("o botão direito não abre os gastos", async () => {
    abrirPainel();
    const moeda = primeiraMoeda(await regiaoDados())!;

    moeda.setPointerCapture = () => {};
    fireEvent.pointerDown(moeda, { button: 2, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(moeda, { button: 2, clientX: 10, clientY: 10, pointerId: 1 });

    expect(endereco()).toBe("/");
  });

  test("valor grande é abreviado sem arredondar demais", async () => {
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, totalExpenses: 1_499_999, byCategory: [categoria("Moradia", 1_499_999)] }));
    abrirPainel();

    expect(texto(primeiraMoeda(await regiaoDados())!)).toBe("MoradiaR$ 1,5 mi");
  });

  test("arrastar uma moeda não sai do resumo", async () => {
    abrirPainel();
    const dados = await regiaoDados();
    const moeda = primeiraMoeda(dados)!;

    moeda.setPointerCapture = () => {};
    fireEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(moeda, { clientX: 90, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(moeda, { clientX: 90, clientY: 40, pointerId: 1 });

    expect(endereco()).toBe("/");
  });

  test("arrastar no instante em que as moedas aparecem também não conta como clique", async () => {
    let arrastou = false;
    const observador = new MutationObserver(() => {
      const moeda = arrastou ? undefined : primeiraMoeda(document.body);
      if (moeda) {
        arrastou = true;
        moeda.setPointerCapture = () => {};
        moeda.dispatchEvent(createEvent.pointerDown(moeda, { clientX: 10, clientY: 10, pointerId: 1 }));
        moeda.dispatchEvent(createEvent.pointerMove(moeda, { clientX: 90, clientY: 40, pointerId: 1 }));
        moeda.dispatchEvent(createEvent.pointerUp(moeda, { clientX: 90, clientY: 40, pointerId: 1 }));
      }
    });
    observador.observe(document.body, { childList: true, subtree: true });
    abrirPainel();
    await regiaoDados();
    observador.disconnect();

    expect(arrastou).toBe(true);
    expect(endereco()).toBe("/");
  });
});

describe("entrou e saiu", () => {
  test("mostra os seis meses com os valores e abre o mês escolhido", async () => {
    const eu = pessoa();
    abrirPainel();
    const lista = await screen.findByRole("list", { name: "Entrou e saiu" });
    const meses = within(lista).getAllByRole("button");
    expect(meses).toHaveLength(6);
    expect(meses.filter((mes) => mes.getAttribute("aria-current") === "true")).toEqual([meses[5]]);
    const novembro = dezembro.history[4]!;
    expect(novembro.month).toBe("2026-11");
    expect(texto(meses[4]!)).toMatch(/novembro de 2026Entrou R\$ 5\.000,00Saiu R\$ 1\.000,00/i);

    await eu.click(meses[4]!);

    expect(parametro("mes")).toBe("2026-11");
    await waitFor(() => expect(backend.para("GET /api/dashboard").at(-1)?.parametros.get("month")).toBe("2026-11"));
  });

  test("sem nenhum valor em seis meses, a seção não aparece", async () => {
    const history = dezembro.history.map(({ month }) => ({ month, income: 0, expenses: 0 }));
    backend.quando("GET /api/dashboard", json(200, { ...dezembro, history }));
    abrirPainel();

    await regiaoDados();
    expect(screen.queryByRole("list", { name: "Entrou e saiu" })).not.toBeInTheDocument();
  });
});

describe("menu do celular", () => {
  test("“Mais” abre e fecha, e fecha sozinho ao trocar de página", async () => {
    const eu = pessoa();
    abrirPainel();
    const menu = await screen.findByRole("navigation", { name: "Principal" });
    const mais = within(menu).getByRole("button", { name: "Mais" });
    expect(mais).toHaveAttribute("aria-expanded", "false");

    await eu.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "true");
    await eu.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "false");

    await eu.click(mais);
    await eu.click(within(menu).getByRole("link", { name: "Categorias" }));
    await waitFor(() => expect(mais).toHaveAttribute("aria-expanded", "false"));
    expect(mais).toHaveFocus();
  });

  test("os links revelados vêm logo depois do botão, e Esc fecha", async () => {
    const eu = pessoa();
    abrirPainel();
    const menu = await screen.findByRole("navigation", { name: "Principal" });
    const mais = within(menu).getByRole("button", { name: "Mais" });
    const ordem = [...menu.querySelectorAll("a, button")].map((elemento) => elemento.textContent);
    expect(ordem).toEqual(["Resumo", "Gastos", "Rendas", "Cartões", "Mais", "Parcelamentos", "Recorrentes", "Metas", "Categorias"]);

    act(() => mais.focus());
    await eu.keyboard("{Enter}{Tab}");
    expect(within(menu).getByRole("link", { name: "Parcelamentos" })).toHaveFocus();
    await eu.keyboard("{Escape}");
    expect(mais).toHaveAttribute("aria-expanded", "false");
    expect(mais).toHaveFocus();
  });

  test("trocar de página com o menu fechado não mexe no foco", async () => {
    const eu = pessoa();
    abrirPainel();
    const menu = await screen.findByRole("navigation", { name: "Principal" });
    const gastos = within(menu).getByRole("link", { name: "Gastos" });

    await eu.click(gastos);
    expect(await screen.findByRole("table", { name: "Gastos" })).toBeVisible();
    expect(gastos).toHaveFocus();
  });
});

describe("reação do Penny", () => {
  test("a moeda cai ao salvar, e não ao excluir", async () => {
    const eu = pessoa();
    const caiu = vi.fn();
    const parar = onCoin(caiu);
    backend
      .quando("GET /api/income-categories", json(200, []))
      .quando("POST /api/income-categories", eco(201, { id: "nova", archived: false }))
      .quando("GET /api/expense-categories", json(200, []));
    abrirPainel("/categorias");

    await eu.click(await screen.findByRole("button", { name: "Nova categoria de renda" }));
    await eu.type(screen.getByLabelText("Nome"), "Aluguel");
    backend.quando("GET /api/income-categories", json(200, [{ id: "nova", name: "Aluguel", color: null, archived: false }]));
    await eu.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Categoria de renda criada.")).toBeInTheDocument();
    expect(caiu).toHaveBeenCalledTimes(1);

    backend.quando("DELETE /api/income-categories/nova", () => new Response(null, { status: 204 }));
    await eu.click(await screen.findByRole("button", { name: "Excluir Aluguel" }));
    await eu.click(screen.getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Categoria de renda excluída.")).toHaveFocus();
    expect(caiu).toHaveBeenCalledTimes(1);
    parar();
  });
});
