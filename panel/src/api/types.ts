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
