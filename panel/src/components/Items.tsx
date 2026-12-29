import type { ReactNode } from "react";
import { formatMoney } from "../lib/format";

export function Items({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className="items" aria-label={label}>
      {children}
    </ul>
  );
}

interface ItemProps {
  name: string;
  details: (string | false | null | undefined)[];
  amount?: number;
  actions?: ReactNode;
  children?: ReactNode;
}

export function Item({ name, details, amount, actions, children }: ItemProps) {
  return (
    <li>
      <p className="row-name">{name}</p>
      <Details values={details} />
      {amount !== undefined && <p className="item-amount">{formatMoney(amount)}</p>}
      {actions && <div className="actions">{actions}</div>}
      {children}
    </li>
  );
}

export function Details({ values }: { values: ItemProps["details"] }) {
  return (
    <span className="details">
      {values.map((value) => value && <span key={value}>{value}</span>)}
    </span>
  );
}

interface ActionsProps {
  name: string;
  onEdit?: (() => void) | undefined;
  onDelete: () => void;
}

export function EditAndDelete({ name, onEdit, onDelete }: ActionsProps) {
  return (
    <>
      {onEdit && (
        <button type="button" className="link" aria-label={`Editar ${name}`} onClick={onEdit}>
          Editar
        </button>
      )}
      <button type="button" className="link" aria-label={`Excluir ${name}`} onClick={onDelete}>
        Excluir
      </button>
    </>
  );
}
