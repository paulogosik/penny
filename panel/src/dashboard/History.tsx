import type { MonthTotals } from "../api/types";
import { formatMoney, formatMonth } from "../lib/format";

interface Props {
  month: string;
  history: MonthTotals[];
  onOpen: (month: string) => void;
}

export function History({ month, history, onOpen }: Props) {
  const highest = Math.max(...history.flatMap(({ income, expenses }) => [income, expenses]), 1);
  if (!history.some(({ income, expenses }) => income > 0 || expenses > 0)) {
    return null;
  }
  return (
    <div className="panel">
      <div className="history-head">
        <h2 id="history-title">Entrou e saiu</h2>
        <p className="history-legend" aria-hidden="true">
          <span className="income">Entrou</span>
          <span className="expenses">Saiu</span>
        </p>
      </div>
      <ul className="history" aria-labelledby="history-title">
        {history.map((entry, index) => (
          <li key={entry.month} style={{ "--order": index }}>
            <button type="button" aria-current={entry.month === month ? "true" : undefined} onClick={() => onOpen(entry.month)}>
              <span className="history-bars" aria-hidden="true">
                <span className="income" style={{ height: `${(entry.income / highest) * 100}%` }} />
                <span className="expenses" style={{ height: `${(entry.expenses / highest) * 100}%` }} />
              </span>
              <span className="history-month">{formatMonth(entry.month).slice(0, 3)}</span>
              <span className="history-tip">
                <strong>{formatMonth(entry.month)}</strong>
                <span>Entrou {formatMoney(entry.income)}</span>
                <span>Saiu {formatMoney(entry.expenses)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
