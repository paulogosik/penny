import { Link } from "react-router";
import type { CreditCardBill } from "../api/types";
import { formatDate, formatMoney } from "../lib/format";

export function BillList({ month, bills }: { month: string; bills: CreditCardBill[] }) {
  return (
    <div className="panel">
      <h2 id="bills-title">Faturas</h2>
      {bills.length === 0 ? (
        <div className="empty">
          <p>Nenhum cartão cadastrado.</p>
          <p>Mande ao bot: “meu cartão Nubank fecha dia 3 e vence dia 10”.</p>
        </div>
      ) : (
        <>
          <ul className="wallet" aria-labelledby="bills-title">
            {bills.map((bill, index) => (
              <li key={bill.creditCardId} style={{ "--order": index }}>
                <Link to={`/cartoes/${bill.creditCardId}?mes=${month}`}>
                  <span className="wallet-name">{bill.name}</span>
                  <span className="wallet-due">Vencimento em {formatDate(bill.dueDate)}</span>
                  <span className="wallet-total">{formatMoney(bill.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="hint">Nos gastos do mês, cada compra no cartão conta no dia em que foi feita.</p>
        </>
      )}
    </div>
  );
}
