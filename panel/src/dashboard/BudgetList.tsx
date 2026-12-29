import { TriangleAlert } from "lucide-react";
import type { CategorySpending } from "../api/types";
import { Tank } from "../components/Tank";
import { categoryIcon } from "../lib/categoryIcon";
import { formatMoney } from "../lib/format";

const NEAR_LIMIT_PERCENT = 80;

type Level = "ok" | "near" | "full" | "over";

interface Budget {
  id: string;
  name: string;
  total: number;
  limit: number;
  percent: number;
  level: Level;
}

function toBudgets(categories: CategorySpending[]): Budget[] {
  return categories.flatMap(({ categoryId: id, name, total, monthlyBudget: limit, budgetUsedPercent }) => {
    if (limit === null) {
      return [];
    }
    const percent = budgetUsedPercent ?? (total > 0 ? 100 : 0);
    return [{ id, name, total, limit, percent, level: levelOf(total, limit, percent) }];
  });
}

function levelOf(total: number, limit: number, percent: number): Level {
  if (total > limit) {
    return "over";
  }
  if (total === limit && limit > 0) {
    return "full";
  }
  return percent >= NEAR_LIMIT_PERCENT ? "near" : "ok";
}

export function BudgetList({ categories }: { categories: CategorySpending[] }) {
  const budgets = toBudgets(categories);
  if (budgets.length === 0) {
    return null;
  }
  return (
    <div className="panel budget-panel">
      <h2 id="budgets-title">Orçamentos</h2>
      <ul className="budgets" aria-labelledby="budgets-title">
        {budgets.map((budget) => {
          const Icon = categoryIcon(budget.name);
          return (
            <li key={budget.id} data-level={budget.level}>
              <p className="budget-name">{budget.name}</p>
              <p className="budget-values">
                {formatMoney(budget.total)} de {formatMoney(budget.limit)}
              </p>
              <Tank
                label={budget.name}
                description={`${formatMoney(budget.total)} de ${formatMoney(budget.limit)}`}
                percent={budget.percent}
                level={budget.level === "full" ? "near" : budget.level}
              >
                <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
              </Tank>
              <Status budget={budget} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Status({ budget: { total, limit, level } }: { budget: Budget }) {
  const text = {
    over: `Passou ${formatMoney(total - limit)} do orçamento`,
    full: "Orçamento todo usado",
    near: `Perto do limite. Restam ${formatMoney(limit - total)}`,
    ok: `Restam ${formatMoney(limit - total)}`,
  }[level];
  return (
    <p className="budget-status">
      {level !== "ok" && <TriangleAlert size={15} strokeWidth={2.6} aria-hidden="true" />}
      {text}
    </p>
  );
}
