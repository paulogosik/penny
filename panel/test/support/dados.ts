import type { CategorySpending, CreditCardBill, Dashboard, User } from "../../src/api/types";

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
};

export function mes(month: string, totalExpenses: number, extras: Partial<Dashboard> = {}): Dashboard {
  return {
    month,
    totalIncome: 0,
    totalExpenses,
    balance: -totalExpenses,
    byCategory: totalExpenses > 0 ? [categoria("Mercado", totalExpenses)] : [],
    creditCardBills: [],
    ...extras,
  };
}
