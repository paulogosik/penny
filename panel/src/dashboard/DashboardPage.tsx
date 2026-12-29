import { useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api/client";
import { Loaded } from "../components/Loaded";
import { MonthNav } from "../components/MonthNav";
import { isMonth } from "../lib/month";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { BillList } from "./BillList";
import { BudgetList } from "./BudgetList";
import { CategoryTable } from "./CategoryTable";
import { Totals } from "./Totals";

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
        {(data) => (
          <section className="summary" aria-label="Resumo do mês" aria-busy={dashboard.loading}>
            <Totals data={data} />
            <div className="columns">
              <CategoryTable categories={data.byCategory} totalExpenses={data.totalExpenses} />
              <div className="side">
                <BudgetList categories={data.byCategory} />
                <BillList bills={data.creditCardBills} />
              </div>
            </div>
          </section>
        )}
      </Loaded>
    </>
  );
}
