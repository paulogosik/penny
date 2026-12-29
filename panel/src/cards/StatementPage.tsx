import { Link, useParams } from "react-router";
import { api } from "../api/client";
import { Loaded } from "../components/Loaded";
import { MonthNav } from "../components/MonthNav";
import { Empty, Results } from "../components/Results";
import { RollingMoney } from "../components/RollingMoney";
import { ExpenseTable } from "../expenses/ExpenseTable";
import { formatDate } from "../lib/format";
import { useLoad } from "../lib/useLoad";
import { useMonth } from "../lib/useMonth";
import { useTitle } from "../lib/useTitle";
import "./cards.css";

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
          <Results label="Fatura do mês" busy={statement.loading} bare>
            <div className="visor statement">
              <h2>{name}</h2>
              <p className="total-value">
                <RollingMoney value={total} />
              </p>
              <p>Vencimento em {formatDate(dueDate)}</p>
            </div>
            <div className="panel">
              {expenses.length === 0 ? <Empty title="Nenhuma compra nesta fatura." /> : <ExpenseTable label="Compras da fatura" expenses={expenses} />}
            </div>
          </Results>
        )}
      </Loaded>
    </>
  );
}
