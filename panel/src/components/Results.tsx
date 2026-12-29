import type { ReactNode } from "react";

export function Results({ label, busy, children }: { label: string; busy: boolean; children: ReactNode }) {
  return (
    <section className="panel results" aria-label={label} aria-busy={busy}>
      {children}
    </section>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p>{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}
