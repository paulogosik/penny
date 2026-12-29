import { useEffect, useState } from "react";
import { api, errorMessage, isUnauthorized } from "../api/client";
import type { Dashboard, User } from "../api/types";
import { Brand } from "../components/Brand";
import { Failure } from "../components/Failure";
import { Loading } from "../components/Loading";
import { BillList } from "./BillList";
import { BudgetList } from "./BudgetList";
import { CategoryTable } from "./CategoryTable";
import { MonthNav } from "./MonthNav";
import { Totals } from "./Totals";

interface Props {
  user: User;
  onLogout: () => void;
  onSessionExpired: () => void;
}

interface MonthRequest {
  month: string | null;
}

interface Result {
  request: MonthRequest;
  data: Dashboard | null;
  error: string | null;
}

export function DashboardPage({ user, onLogout, onSessionExpired }: Props) {
  const [request, setRequest] = useState<MonthRequest>({ month: null });
  const [result, setResult] = useState<Result | null>(null);
  const [currentMonth, setCurrentMonth] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api.dashboard(request.month, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) {
          return;
        }
        setResult({ request, data, error: null });
        if (request.month === null) {
          setCurrentMonth(data.month);
        }
      },
      (error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (isUnauthorized(error)) {
          onSessionExpired();
          return;
        }
        setResult({ request, data: null, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [request]);

  function open(month: string | null) {
    setLogoutError(null);
    setRequest({ month });
  }

  async function logout() {
    setLeaving(true);
    setLogoutError(null);
    try {
      await api.logout();
      onLogout();
    } catch (error) {
      if (isUnauthorized(error)) {
        onLogout();
        return;
      }
      setLogoutError(`Você continua conectado. ${errorMessage(error)}`);
      setLeaving(false);
    }
  }

  const loading = result?.request !== request;
  const month = request.month ?? currentMonth;

  return (
    <>
      <header className="topbar">
        <Brand />
        {user.name && <span className="person">{user.name}</span>}
        <button type="button" className="button" disabled={leaving} onClick={logout}>
          Sair
        </button>
      </header>
      <main className="page">
        {logoutError && (
          <p className="error" role="alert">
            {logoutError}
          </p>
        )}
        <MonthNav month={month} isCurrent={month === currentMonth} onChange={open} />
        <Content result={result} loading={loading} onRetry={() => open(request.month)} />
      </main>
    </>
  );
}

function Content({ result, loading, onRetry }: { result: Result | null; loading: boolean; onRetry: () => void }) {
  if (result?.data) {
    const { data } = result;
    return (
      <section className="summary" aria-label="Resumo do mês" aria-busy={loading}>
        <Totals data={data} />
        <div className="columns">
          <CategoryTable categories={data.byCategory} totalExpenses={data.totalExpenses} />
          <div className="side">
            <BudgetList categories={data.byCategory} />
            <BillList bills={data.creditCardBills} />
          </div>
        </div>
      </section>
    );
  }
  if (loading || !result?.error) {
    return <Loading />;
  }
  return <Failure message={result.error} onRetry={onRetry} />;
}
