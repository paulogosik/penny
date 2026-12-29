import { useEffect, useState } from "react";
import { api, errorMessage, isUnauthorized } from "./api/client";
import type { User } from "./api/types";
import { Failure } from "./components/Failure";
import { Loading } from "./components/Loading";
import { DashboardPage } from "./dashboard/DashboardPage";
import { LoginPage } from "./login/LoginPage";

type Session =
  | { status: "checking" }
  | { status: "failed"; message: string }
  | { status: "signedOut"; notice: string | null }
  | { status: "signedIn"; user: User };

const CHECKING: Session = { status: "checking" };

export function App() {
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
        <DashboardPage
          user={session.user}
          onLogout={() => setSession({ status: "signedOut", notice: null })}
          onSessionExpired={() => setSession({ status: "signedOut", notice: "Sua sessão terminou. Entre de novo." })}
        />
      );
  }
}
