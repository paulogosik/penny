import type { CategorySpending, Dashboard } from "../api/types";

export type Mood = "happy" | "worried" | "sleepy" | "thinking";

type Situation = Pick<Dashboard, "totalExpenses" | "totalIncome" | "balance" | "byCategory">;

const isEmpty = ({ totalExpenses, totalIncome }: Situation) => totalExpenses === 0 && totalIncome === 0;
export const isOverspent = ({ totalIncome, balance }: Situation) => totalIncome > 0 && balance < 0;
const excess = ({ total, monthlyBudget }: CategorySpending) => (monthlyBudget === null ? 0 : total - monthlyBudget);

function overBudget({ byCategory }: Situation): CategorySpending[] {
  return byCategory.filter((category) => excess(category) > 0).sort((a, b) => excess(b) - excess(a));
}

export function moodOf(situation: Situation): Mood {
  if (isEmpty(situation)) {
    return "sleepy";
  }
  return overBudget(situation).length > 0 || isOverspent(situation) ? "worried" : "happy";
}

export function remarkOf(situation: Situation): string {
  if (isEmpty(situation)) {
    return "Nada por aqui ainda. Me chama quando gastar.";
  }
  const [worst, ...others] = overBudget(situation);
  if (worst) {
    return others.length > 0 ? `${worst.name} e mais ${others.length} passaram do orçamento.` : `${worst.name} passou do orçamento.`;
  }
  return isOverspent(situation) ? "Saiu mais do que entrou." : "Tudo sob controle.";
}
