import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router";
import { api, errorMessage, isUnauthorized } from "./api/client";
import type { User } from "./api/types";
import { CategoriesPage } from "./categories/CategoriesPage";
import { CardsPage } from "./cards/CardsPage";
import { StatementPage } from "./cards/StatementPage";
import { AppShell } from "./components/AppShell";
import { Failure } from "./components/Failure";
import { Loading } from "./components/Loading";
import { DashboardPage } from "./dashboard/DashboardPage";
import { ExpensesPage } from "./expenses/ExpensesPage";
import { GoalsPage } from "./goals/GoalsPage";
import { IncomesPage } from "./incomes/IncomesPage";
import { InstallmentsPage } from "./installments/InstallmentsPage";
import { LoginPage } from "./login/LoginPage";
import { RecurringPage } from "./recurring/RecurringPage";
import { SessionContext } from "./session";

type Session =
  | { status: "checking" }
  | { status: "failed"; message: string }
  | { status: "signedOut"; notice: string | null }
  | { status: "signedIn"; user: User };

const CHECKING: Session = { status: "checking" };

export function App() {
  return (
    <BrowserRouter>
      <Panel />
    </BrowserRouter>
  );
}

function Panel() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session>(CHECKING);
  const checking = session.status === "checking";

  useEffect(() => {
    if (!checking) {
      return;
    }
    const controller = new AbortController();
    api.me(controller.signal).then(
      (user) => {
        if (!controller.signal.aborted) {
          setSession({ status: "signedIn", user });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setSession(isUnauthorized(error) ? { status: "signedOut", notice: null } : { status: "failed", message: errorMessage(error) });
        }
      },
    );
    return () => controller.abort();
  }, [checking]);

  function leave() {
    navigate("/", { replace: true });
    setSession({ status: "signedOut", notice: null });
  }

  function expire() {
    setSession({ status: "signedOut", notice: "Sua sessão terminou. Entre de novo." });
  }

  switch (session.status) {
    case "checking":
      return (
        <main className="centered">
          <Loading />
        </main>
      );
    case "failed":
      return (
        <main className="centered">
          <Failure message={session.message} onRetry={() => setSession(CHECKING)} />
        </main>
      );
    case "signedOut":
      return <LoginPage notice={session.notice} onLogin={(user) => setSession({ status: "signedIn", user })} />;
    case "signedIn":
      return (
        <SessionContext value={{ user: session.user, onExpired: expire }}>
          <Routes>
            <Route element={<AppShell onLogout={leave} />}>
              <Route index element={<DashboardPage />} />
              <Route path="gastos" element={<ExpensesPage />} />
              <Route path="rendas" element={<IncomesPage />} />
              <Route path="cartoes" element={<CardsPage />} />
              <Route path="cartoes/:id" element={<StatementPage />} />
              <Route path="parcelamentos" element={<InstallmentsPage />} />
              <Route path="recorrentes" element={<RecurringPage />} />
              <Route path="metas" element={<GoalsPage />} />
              <Route path="categorias" element={<CategoriesPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </SessionContext>
      );
  }
}
