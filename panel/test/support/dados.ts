import type {
  CategorySpending,
  CreditCard,
  CreditCardBill,
  Dashboard,
  Expense,
  ExpenseCategory,
  Goal,
  Income,
  IncomeCategory,
  InstallmentPlan,
  Page,
  RecurringExpense,
  RecurringIncome,
  Statement,
  User,
} from "../../src/api/types";

export const usuario: User = {
  id: "0b1f6a52-3c1e-4c35-9a55-0d3b8a0c1a11",
  telegramUserId: 555,
  name: "Ana Souza",
  timezone: "America/Sao_Paulo",
  phoneNumber: "+5511987654321",
  createdAt: "2026-10-10T12:00:00Z",
};

export function categoria(name: string, total: number, orcamento: number | null = null, percentual: number | null = null): CategorySpending {
  return { categoryId: `categoria-${name}`, name, color: null, total, monthlyBudget: orcamento, budgetUsedPercent: percentual };
}

export function fatura(name: string, dueDate: string, total: number): CreditCardBill {
  return { creditCardId: `cartao-${name}`, name, billingMonth: `${dueDate.slice(0, 7)}-01`, dueDate, total };
}

export const dezembro: Dashboard = {
  month: "2026-12",
  totalIncome: 5000,
  totalExpenses: 1250.5,
  balance: 3749.5,
  byCategory: [
    categoria("Mercado", 800.5, 1000, 80.1),
    categoria("Moradia", 400),
    categoria("Lazer", 50, 40, 125),
    categoria("Transporte", 0, 200, 0),
  ],
  creditCardBills: [fatura("Nubank", "2026-12-10", 600), fatura("Inter", "2026-12-31", 0)],
  daily: [
    { date: "2026-12-05", total: 400 },
    { date: "2026-12-10", total: 850.5 },
  ],
  previousDaily: [{ date: "2026-11-08", total: 1000 }],
  history: [
    { month: "2026-07", income: 0, expenses: 0 },
    { month: "2026-08", income: 0, expenses: 0 },
    { month: "2026-09", income: 4000, expenses: 3000 },
    { month: "2026-10", income: 5000, expenses: 5200 },
    { month: "2026-11", income: 5000, expenses: 1000 },
    { month: "2026-12", income: 5000, expenses: 1250.5 },
  ],
};

export function mes(month: string, totalExpenses: number, extras: Partial<Dashboard> = {}): Dashboard {
  return {
    month,
    totalIncome: 0,
    totalExpenses,
    balance: -totalExpenses,
    byCategory: totalExpenses > 0 ? [categoria("Mercado", totalExpenses)] : [],
    creditCardBills: [],
    daily: [],
    previousDaily: [],
    history: [],
    ...extras,
  };
}

export function categoriaCadastrada(name: string, extras: Partial<ExpenseCategory> = {}): ExpenseCategory {
  return { id: `cat-${name}`, name, color: null, monthlyBudget: null, fallback: false, archived: false, ...extras };
}

export function cartao(name: string, extras: Partial<CreditCard> = {}): CreditCard {
  return { id: `card-${name}`, name, closingDay: 3, dueDay: 10, creditLimit: null, archived: false, ...extras };
}

export const categorias = [
  categoriaCadastrada("Lazer", { archived: true }),
  categoriaCadastrada("Mercado", { color: "#22AA55", monthlyBudget: 1000 }),
  categoriaCadastrada("Outros", { fallback: true }),
  categoriaCadastrada("Pets", { archived: true }),
  categoriaCadastrada("Transporte"),
];

export const cartoes = [cartao("Antigo", { archived: true }), cartao("Inter"), cartao("Nubank"), cartao("Velho", { archived: true })];

export function gasto(description: string, extras: Partial<Expense> = {}): Expense {
  return {
    id: `gasto-${description}`,
    categoryId: "cat-Mercado",
    categoryName: "Mercado",
    amount: 45.9,
    description,
    occurredOn: "2026-12-10",
    source: "telegram_text",
    creditCardId: null,
    creditCardName: null,
    billingMonth: null,
    installment: null,
    recurringExpenseId: null,
    createdAt: "2026-12-10T12:00:00Z",
    ...extras,
  };
}

export function pagina(content: Expense[], extras: Partial<Page<Expense>> = {}): Page<Expense> {
  return { content, page: 0, size: 20, totalElements: content.length, totalPages: content.length > 0 ? 1 : 0, ...extras };
}

export function categoriaDeRenda(name: string, extras: Partial<IncomeCategory> = {}): IncomeCategory {
  return { id: `cr-${name}`, name, color: null, archived: false, ...extras };
}

export const categoriasDeRenda = [
  categoriaDeRenda("Aluguel recebido", { archived: true }),
  categoriaDeRenda("Freelance", { color: "#AA5522" }),
  categoriaDeRenda("Salário"),
];

export function renda(description: string, extras: Partial<Income> = {}): Income {
  return {
    id: `renda-${description}`,
    categoryId: "cr-Salário",
    categoryName: "Salário",
    amount: 5000,
    description,
    receivedOn: "2026-12-05",
    source: "panel",
    recurringIncomeId: null,
    createdAt: "2026-12-05T12:00:00Z",
    ...extras,
  };
}

const semAcento = (texto: string) => texto.normalize("NFD").replace(/[^\w-]/g, "");

export function rendaFixa(description: string, extras: Partial<RecurringIncome> = {}): RecurringIncome {
  return {
    id: `rf-${semAcento(description)}`,
    categoryId: "cr-Salário",
    categoryName: "Salário",
    description,
    amount: 5000,
    dayOfMonth: 5,
    startsOn: "2026-01-01",
    endsOn: null,
    active: true,
    lastGeneratedMonth: null,
    ...extras,
  };
}

export function gastoFixo(description: string, extras: Partial<RecurringExpense> = {}): RecurringExpense {
  return {
    ...rendaFixa(description),
    id: `gf-${semAcento(description)}`,
    categoryId: "cat-Mercado",
    categoryName: "Mercado",
    amount: 1500,
    creditCardId: null,
    creditCardName: null,
    ...extras,
  };
}

export function meta(name: string, extras: Partial<Goal> = {}): Goal {
  return { id: `meta-${name}`, name, targetAmount: 2000, savedAmount: 500, targetDate: null, achievedAt: null, progressPercent: 25, ...extras };
}

export function extrato(name: string, expenses: Expense[], extras: Partial<Statement> = {}): Statement {
  return {
    creditCardId: `card-${name}`,
    name,
    billingMonth: "2026-12-01",
    dueDate: "2026-12-10",
    total: expenses.reduce((soma, item) => soma + item.amount, 0),
    expenses,
    ...extras,
  };
}

export function parcelamento(description: string, valores: number[], extras: Partial<InstallmentPlan> = {}): InstallmentPlan {
  const total = Math.round(valores.reduce((soma, valor) => soma + valor, 0) * 100) / 100;
  const id = `plano-${semAcento(description)}`;
  return {
    id,
    description,
    totalAmount: total,
    installmentsCount: valores.length,
    purchasedOn: "2026-12-15",
    creditCardId: "card-Nubank",
    creditCardName: "Nubank",
    categoryId: "cat-Mercado",
    categoryName: "Mercado",
    installments: valores.map((amount, indice) =>
      gasto(description, {
        id: `${id}-${indice + 1}`,
        amount,
        creditCardId: "card-Nubank",
        creditCardName: "Nubank",
        billingMonth: `2027-${String(indice + 2).padStart(2, "0")}-01`,
        installment: { planId: id, number: indice + 1, count: valores.length, totalAmount: total },
      }),
    ),
    ...extras,
  };
}
