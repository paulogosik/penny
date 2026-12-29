import { Link } from "react-router";
import type { CategorySpending } from "../api/types";
import { Empty } from "../components/Results";
import { formatMoney, formatShare } from "../lib/format";
import { CoinJar } from "./CoinJar";

interface Props {
  month: string;
  categories: CategorySpending[];
  totalExpenses: number;
}

export function CategoryTable({ month, categories, totalExpenses }: Props) {
  const spent = categories.filter((category) => category.total > 0);
  const largest = Math.max(...spent.map((category) => category.total));
  const linkTo = (categoryId: string) => `/gastos?mes=${month}&categoria=${categoryId}`;

  if (spent.length === 0) {
    return (
      <div className="panel">
        <Empty title="Nenhum gasto neste mês.">Mande uma mensagem ao bot, como “uber ontem 23,50”, e ele aparece aqui.</Empty>
      </div>
    );
  }

  return (
    <div className="panel spending">
      <div>
        <h2>Para onde foi</h2>
        <CoinJar categories={spent} linkTo={linkTo} />
      </div>
      <table aria-label="Gastos por categoria">
        <thead className="sr-only">
          <tr>
            <th scope="col">Categoria</th>
            <th scope="col">Valor</th>
            <th scope="col">Parte</th>
          </tr>
        </thead>
        <tbody>
          {spent.map((category, index) => (
            <tr key={category.categoryId} style={{ "--order": index }}>
              <th scope="row">
                <Link to={linkTo(category.categoryId)}>{category.name}</Link>
                <span className="bar-track">
                  <span className="bar" data-testid="barra" style={{ width: `${(category.total / largest) * 100}%` }} />
                </span>
              </th>
              <td>{formatMoney(category.total)}</td>
              <td className="share">{formatShare(category.total, totalExpenses)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
