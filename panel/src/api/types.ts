export interface User {
  id: string;
  telegramUserId: number;
  name: string | null;
  timezone: string;
  phoneNumber: string | null;
  createdAt: string;
}

export interface CategorySpending {
  categoryId: string;
  name: string;
  color: string | null;
  total: number;
  monthlyBudget: number | null;
  budgetUsedPercent: number | null;
}

export interface CreditCardBill {
  creditCardId: string;
  name: string;
  billingMonth: string;
  dueDate: string;
  total: number;
}

export interface Dashboard {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  byCategory: CategorySpending[];
  creditCardBills: CreditCardBill[];
}

export interface Installment {
  planId: string;
  number: number;
  count: number;
  totalAmount: number;
}

export interface Expense {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  description: string;
  occurredOn: string;
  source: "telegram_text" | "telegram_photo" | "panel" | "recurring";
  creditCardId: string | null;
  creditCardName: string | null;
  billingMonth: string | null;
  installment: Installment | null;
  recurringExpenseId: string | null;
  createdAt: string;
}

export interface ExpenseInput {
  categoryId: string;
  amount: number;
  description: string;
  occurredOn: string;
  creditCardId: string | null;
}

export interface ExpenseQuery {
  from: string;
  to: string;
  categoryId: string | null;
  creditCardId: string | null;
  page: number;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  color: string | null;
  monthlyBudget: number | null;
  fallback: boolean;
  archived: boolean;
}

export interface ExpenseCategoryInput {
  name: string;
  color: string | null;
  monthlyBudget: number | null;
}

export interface CreditCard {
  id: string;
  name: string;
  closingDay: number;
  dueDay: number;
  creditLimit: number | null;
  archived: boolean;
}
