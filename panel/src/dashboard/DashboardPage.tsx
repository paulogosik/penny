import { useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api/client";
import type { Dashboard } from "../api/types";
import { Loaded } from "../components/Loaded";
import { MonthNav } from "../components/MonthNav";
import { isMonth } from "../lib/month";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { BillList } from "./BillList";
import { BudgetList } from "./BudgetList";
import { CategoryTable } from "./CategoryTable";
import { History } from "./History";
import { Visor } from "./Visor";
import "./dashboard.css";

export function DashboardPage() {
  useTitle("Resumo");
  const [params, setParams] = useSearchParams();
  const [currentMonth, setCurrentMonth] = useState<string | null>(null);
  const requested = params.get("mes");
  const chosenMonth = requested !== null && isMonth(requested) ? requested : null;
  const month = chosenMonth ?? currentMonth;

  const dashboard = useLoad(chosenMonth ?? "atual", async (signal) => {
    const data = await api.dashboard(chosenMonth, signal);
    if (chosenMonth === null) {
      setCurrentMonth(data.month);
    }
    return data;
  });

  return (
    <>
      <MonthNav month={month} isCurrent={month === currentMonth} onChange={(next) => setParams(next === null ? {} : { mes: next })} />
      <Loaded load={dashboard}>
        {(data) => <Summary data={data} busy={dashboard.loading} onOpen={(next) => setParams({ mes: next })} />}
      </Loaded>
    </>
  );
}

function Summary({ data, busy, onOpen }: { data: Dashboard; busy: boolean; onOpen: (month: string) => void }) {
  const hasBudgets = data.byCategory.some(({ monthlyBudget }) => monthlyBudget !== null);
  const history = <History month={data.month} history={data.history} onOpen={onOpen} />;

  return (
    <section className="summary" aria-label="Resumo do mês" aria-busy={busy}>
      <Visor data={data} />
      <CategoryTable month={data.month} categories={data.byCategory} totalExpenses={data.totalExpenses} />
      <div className="columns">
        {hasBudgets ? <BudgetList categories={data.byCategory} /> : history}
        <BillList month={data.month} bills={data.creditCardBills} />
      </div>
      {hasBudgets && history}
    </section>
  );
}
