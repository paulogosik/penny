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

export interface DailyTotal {
  date: string;
  total: number;
}

export interface MonthTotals {
  month: string;
  income: number;
  expenses: number;
}

export interface Dashboard {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  byCategory: CategorySpending[];
  creditCardBills: CreditCardBill[];
  daily: DailyTotal[];
  previousDaily: DailyTotal[];
  history: MonthTotals[];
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

export interface CreditCardInput {
  name: string;
  closingDay: number;
  dueDay: number;
  creditLimit: number | null;
}

export interface Statement {
  creditCardId: string;
  name: string;
  billingMonth: string;
  dueDate: string;
  total: number;
  expenses: Expense[];
}

export interface InstallmentPlan {
  id: string;
  description: string;
  totalAmount: number;
  installmentsCount: number;
  purchasedOn: string;
  creditCardId: string;
  creditCardName: string;
  categoryId: string;
  categoryName: string;
  installments: Expense[];
}

export interface InstallmentPlanInput {
  creditCardId: string;
  categoryId: string;
  description: string;
  totalAmount: number;
  installmentsCount: number;
  purchasedOn: string;
}

export interface IncomeCategory {
  id: string;
  name: string;
  color: string | null;
  archived: boolean;
}

export interface IncomeCategoryInput {
  name: string;
  color: string | null;
}

export interface Income {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  description: string;
  receivedOn: string;
  source: "panel" | "recurring";
  recurringIncomeId: string | null;
  createdAt: string;
}

export interface IncomeInput {
  categoryId: string;
  amount: number;
  description: string;
  receivedOn: string;
}

export interface RecurringIncome {
  id: string;
  categoryId: string;
  categoryName: string;
  description: string;
  amount: number;
  dayOfMonth: number;
  startsOn: string;
  endsOn: string | null;
  active: boolean;
  lastGeneratedMonth: string | null;
}

export interface RecurringExpense extends RecurringIncome {
  creditCardId: string | null;
  creditCardName: string | null;
}

export interface RecurringIncomeInput {
  categoryId: string;
  description: string;
  amount: number;
  dayOfMonth: number;
  startsOn: string;
  endsOn: string | null;
  active: boolean;
}

export interface RecurringExpenseInput extends RecurringIncomeInput {
  creditCardId: string | null;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  achievedAt: string | null;
  progressPercent: number;
}

export interface GoalInput {
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
}
