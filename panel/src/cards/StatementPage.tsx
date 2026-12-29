import { Link, useParams } from "react-router";
import { api } from "../api/client";
import { Loaded } from "../components/Loaded";
import { MonthNav } from "../components/MonthNav";
import { Empty, Results } from "../components/Results";
import { ExpenseTable } from "../expenses/ExpenseTable";
import { formatDate, formatMoney } from "../lib/format";
import { useLoad } from "../lib/useLoad";
import { useMonth } from "../lib/useMonth";
import { useTitle } from "../lib/useTitle";

export function StatementPage() {
  useTitle("Fatura");
  const { id = "" } = useParams();
  const { month, isCurrent, setMonth } = useMonth();
  const statement = useLoad(`${id} ${month}`, (signal) => api.creditCards.statement(id, month, signal));

  return (
    <>
      <Link className="link" to="/cartoes">
        Voltar para cartões
      </Link>
      <MonthNav month={month} isCurrent={isCurrent} onChange={setMonth} />
      <Loaded load={statement}>
        {({ name, dueDate, total, expenses }) => (
          <Results label="Fatura do mês" busy={statement.loading}>
            <h2>{name}</h2>
            <p className="count">
              {formatMoney(total)}, vencimento em {formatDate(dueDate)}
            </p>
            {expenses.length === 0 ? <Empty title="Nenhuma compra nesta fatura." /> : <ExpenseTable label="Compras da fatura" expenses={expenses} />}
          </Results>
        )}
      </Loaded>
    </>
  );
}
