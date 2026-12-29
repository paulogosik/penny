import { type ReactNode, useId } from "react";
import type { Dashboard } from "../api/types";
import { formatMoney } from "../lib/format";

export function Totals({ data }: { data: Dashboard }) {
  return (
    <div className="totals">
      <Total label="Gastos" value={data.totalExpenses} lead />
      <Total label="Renda" value={data.totalIncome} />
      <Total label="Saldo" value={data.balance}>
        {data.balance < 0 && <p className="total-note">Você gastou mais do que recebeu</p>}
      </Total>
    </div>
  );
}

function Total({ label, value, lead = false, children }: { label: string; value: number; lead?: boolean; children?: ReactNode }) {
  const id = useId();
  return (
    <div className={lead ? "total lead-total" : "total"} role="group" aria-labelledby={id}>
      <p className="total-label" id={id}>
        {label}
      </p>
      <p className="total-value">{formatMoney(value)}</p>
      {children}
    </div>
  );
}
