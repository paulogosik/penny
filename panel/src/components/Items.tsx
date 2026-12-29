import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney } from "../lib/format";

export function Items({ label, look = "rows", children }: { label: string; look?: "rows" | "tiles"; children: ReactNode }) {
  return (
    <ul className={`items ${look}`} aria-label={label}>
      {children}
    </ul>
  );
}

interface ItemProps {
  name: string;
  details: (string | false | null | undefined)[];
  media?: ReactNode;
  amount?: number;
  actions?: ReactNode;
  children?: ReactNode;
}

export function Item({ name, details, media, amount, actions, children }: ItemProps) {
  return (
    <li>
      {media}
      <div className="item-text">
        <p className="row-name">{name}</p>
        <Details values={details} />
      </div>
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
  onDelete?: (() => void) | undefined;
}

export function EditAndDelete({ name, onEdit, onDelete }: ActionsProps) {
  return (
    <>
      {onEdit && (
        <button type="button" className="icon-button" title="Editar" aria-label={`Editar ${name}`} onClick={onEdit}>
          <Pencil size={19} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      {onDelete && (
        <button type="button" className="icon-button removes" title="Excluir" aria-label={`Excluir ${name}`} onClick={onDelete}>
          <Trash2 size={19} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
