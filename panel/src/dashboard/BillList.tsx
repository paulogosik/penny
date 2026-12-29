import type { CreditCardBill } from "../api/types";
import { formatDate, formatMoney } from "../lib/format";

export function BillList({ bills }: { bills: CreditCardBill[] }) {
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
          <ul className="rows" aria-labelledby="bills-title">
            {bills.map((bill) => (
              <li key={bill.creditCardId} className="bill">
                <p className="row-name">{bill.name}</p>
                <p className="due">Vencimento em {formatDate(bill.dueDate)}</p>
                <p className="bill-total">{formatMoney(bill.total)}</p>
              </li>
            ))}
          </ul>
          <p className="hint">Nos gastos do mês, cada compra no cartão conta no dia em que foi feita.</p>
        </>
      )}
    </div>
  );
}
