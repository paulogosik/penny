import type { ReactNode } from "react";
import { Penny } from "../penny/Penny";

interface Props {
  label: string;
  busy: boolean;
  bare?: boolean;
  children: ReactNode;
}

export function Results({ label, busy, bare = false, children }: Props) {
  return (
    <section className={bare ? "results" : "panel results"} aria-label={label} aria-busy={busy}>
      {children}
    </section>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mascot-message">
      <Penny mood="sleepy" size={132} />
      <div className="empty">
        <p>{title}</p>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
