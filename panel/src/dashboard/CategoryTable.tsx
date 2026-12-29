import type { CategorySpending } from "../api/types";
import { formatMoney, formatShare } from "../lib/format";

interface Props {
  categories: CategorySpending[];
  totalExpenses: number;
}

export function CategoryTable({ categories, totalExpenses }: Props) {
  const spent = categories.filter((category) => category.total > 0);
  const largest = Math.max(...spent.map((category) => category.total));

  return (
    <div className="panel">
      <h2 id="categories-title">Gastos por categoria</h2>
      {spent.length === 0 ? (
        <div className="empty">
          <p>Nenhum gasto neste mês.</p>
          <p>Mande uma mensagem ao bot, como “uber ontem 23,50”, e ele aparece aqui.</p>
        </div>
      ) : (
        <table aria-labelledby="categories-title">
          <thead>
            <tr>
              <th scope="col">Categoria</th>
              <th scope="col">Valor</th>
              <th scope="col">Parte</th>
            </tr>
          </thead>
          <tbody>
            {spent.map((category) => (
              <tr key={category.categoryId}>
                <th scope="row">
                  {category.name}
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
      )}
    </div>
  );
}
