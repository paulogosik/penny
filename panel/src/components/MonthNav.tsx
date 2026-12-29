import { addMonths, formatMonth } from "../lib/format";

interface Props {
  month: string | null;
  isCurrent: boolean;
  onChange: (month: string | null) => void;
}

export function MonthNav({ month, isCurrent, onChange }: Props) {
  const step = (delta: number) => month && onChange(addMonths(month, delta));

  return (
    <nav className="month" aria-label="Mês">
      <button type="button" className="arrow" aria-label="Mês anterior" disabled={!month} onClick={() => step(-1)}>
        <Chevron direction="left" />
      </button>
      <h1 aria-live="polite">{month ? formatMonth(month) : "Este mês"}</h1>
      <button type="button" className="arrow" aria-label="Próximo mês" disabled={!month} onClick={() => step(1)}>
        <Chevron direction="right" />
      </button>
      {!isCurrent && (
        <button type="button" className="link" onClick={() => onChange(null)}>
          Voltar ao mês atual
        </button>
      )}
    </nav>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d={direction === "left" ? "M12 4.5 6.5 10 12 15.5" : "M8 4.5 13.5 10 8 15.5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
