import type { CategorySpending } from "../api/types";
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
    <div className="panel">
      <h2 id="budgets-title">Orçamentos</h2>
      <ul className="rows" aria-labelledby="budgets-title">
        {budgets.map((budget) => (
          <li key={budget.id} className={`budget ${budget.level}`}>
            <p className="row-name">{budget.name}</p>
            <p className="budget-values">
              <strong>{formatMoney(budget.total)}</strong> de {formatMoney(budget.limit)}
            </p>
            <div
              className="meter"
              role="meter"
              aria-label={budget.name}
              aria-valuemin={0}
              aria-valuemax={Math.max(100, budget.percent)}
              aria-valuenow={budget.percent}
              aria-valuetext={`${formatMoney(budget.total)} de ${formatMoney(budget.limit)}`}
            >
              <span className="measure" data-testid="medida" style={{ width: `${Math.min(100, budget.percent)}%` }} />
            </div>
            <Status budget={budget} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Status({ budget: { total, limit, level } }: { budget: Budget }) {
  switch (level) {
    case "over":
      return (
        <p className="budget-status">
          <Warning /> Passou {formatMoney(total - limit)} do orçamento
        </p>
      );
    case "full":
      return (
        <p className="budget-status">
          <Warning /> Orçamento todo usado
        </p>
      );
    case "near":
      return (
        <p className="budget-status">
          <Warning /> Perto do limite. Restam {formatMoney(limit - total)}
        </p>
      );
    case "ok":
      return <p className="budget-status">Restam {formatMoney(limit - total)}</p>;
  }
}

function Warning() {
  return (
    <svg className="warning" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M7 1.2 13.2 12.4H.8z" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      <path d="M7 5.2v3.4M7 10.3v.4" stroke="var(--surface)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
