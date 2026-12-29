import { ChartPie, CreditCard, Ellipsis, Layers, PiggyBank, ReceiptText, Repeat, Tags, Wallet } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { api, errorMessage, isUnauthorized } from "../api/client";
import { Penny } from "../penny/Penny";
import { useSession } from "../session";

const PAGES = [
  { to: "/", label: "Resumo", Icon: ChartPie },
  { to: "/gastos", label: "Gastos", Icon: ReceiptText },
  { to: "/rendas", label: "Rendas", Icon: Wallet, extra: true },
  { to: "/cartoes", label: "Cartões", Icon: CreditCard },
  { to: "/parcelamentos", label: "Parcelamentos", Icon: Layers, extra: true },
  { to: "/recorrentes", label: "Recorrentes", Icon: Repeat, extra: true },
  { to: "/metas", label: "Metas", Icon: PiggyBank },
  { to: "/categorias", label: "Categorias", Icon: Tags, extra: true },
];

export function AppShell({ onLogout }: { onLogout: () => void }) {
  const { user } = useSession();
  const location = useLocation();
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<{ message: string; place: string } | null>(null);

  useEffect(() => setOpen(false), [location.pathname]);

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
    <div className="shell">
      <header className="side">
        <Link to="/" className="brand">
          <Penny size={104} reacts entrance />
          <span>Penny</span>
        </Link>
        <div className="pedestal">
          <nav className="menu" aria-label="Principal" data-open={open}>
            {PAGES.map(({ to, label, Icon, extra }) => (
              <NavLink key={to} to={to} className={extra ? "extra" : ""}>
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        className="menu-pill"
                        layoutId="menu-pill"
                        transition={{ type: "spring", stiffness: 480, damping: 34 }}
                      />
                    )}
                    <Icon size={20} strokeWidth={2.3} aria-hidden="true" />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
            <button type="button" className="menu-more" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Ellipsis size={20} strokeWidth={2.3} aria-hidden="true" />
              Mais
            </button>
          </nav>
          <div className="account">
            {user.name && <span className="person">{user.name}</span>}
            <button type="button" className="button leave" disabled={leaving} onClick={logout}>
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        {failure?.place === location.key && (
          <p className="error" role="alert">
            {failure.message}
          </p>
        )}
        <div key={location.pathname} className="stage">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
