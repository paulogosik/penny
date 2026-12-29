import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { api, errorMessage, isUnauthorized } from "../api/client";
import { useSession } from "../session";
import { Brand } from "./Brand";

export function AppShell({ onLogout }: { onLogout: () => void }) {
  const { user } = useSession();
  const location = useLocation();
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState<{ message: string; place: string } | null>(null);

  async function logout() {
    setLeaving(true);
    setFailure(null);
    try {
      await api.logout();
      onLogout();
    } catch (error) {
      if (isUnauthorized(error)) {
        onLogout();
        return;
      }
      setFailure({ message: `Você continua conectado. ${errorMessage(error)}`, place: location.key });
      setLeaving(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <Brand />
        <nav className="menu" aria-label="Principal">
          <NavLink to="/">
            Resumo
          </NavLink>
          <NavLink to="/gastos">Gastos</NavLink>
          <NavLink to="/rendas">Rendas</NavLink>
          <NavLink to="/cartoes">Cartões</NavLink>
          <NavLink to="/parcelamentos">Parcelamentos</NavLink>
          <NavLink to="/recorrentes">Recorrentes</NavLink>
          <NavLink to="/metas">Metas</NavLink>
          <NavLink to="/categorias">Categorias</NavLink>
        </nav>
        {user.name && <span className="person">{user.name}</span>}
        <button type="button" className="button" disabled={leaving} onClick={logout}>
          Sair
        </button>
      </header>
      <main className="page">
        {failure?.place === location.key && (
          <p className="error" role="alert">
            {failure.message}
          </p>
        )}
        <Outlet />
      </main>
    </>
  );
}
