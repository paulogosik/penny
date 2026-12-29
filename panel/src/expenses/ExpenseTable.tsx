import type { Expense } from "../api/types";
import { CoinBadge } from "../components/CoinBadge";
import { Details, EditAndDelete } from "../components/Items";
import { formatDate, formatMoney, formatMonth } from "../lib/format";

interface Props {
  label: string;
  expenses: Expense[];
  actions?: { onEdit: (expense: Expense) => void; onDelete: (expense: Expense) => void };
}

export function ExpenseTable({ label, expenses, actions }: Props) {
  return (
    <table className="expenses" aria-label={label}>
      <thead className="sr-only">
        <tr>
          <th scope="col">Gasto</th>
          <th scope="col">Data</th>
          <th scope="col">Valor</th>
          {actions && <th scope="col">Ações</th>}
        </tr>
      </thead>
      <tbody>
        {expenses.map((expense, index) => (
          <tr key={expense.id} style={{ "--order": index }}>
            <th scope="row">
              <span className="expense-name">
                <CoinBadge name={expense.categoryName} />
                <span className="item-text">
                  <span className="row-name">{expense.description}</span>
                  <Details
                    values={[
                      expense.categoryName,
                      actions && billOf(expense),
                      expense.installment && `Parcela ${expense.installment.number} de ${expense.installment.count}`,
                      expense.recurringExpenseId && "Gasto fixo",
                    ]}
                  />
                </span>
              </span>
            </th>
            <td className="date">{formatDate(expense.occurredOn)}</td>
            <td className="amount">{formatMoney(expense.amount)}</td>
            {actions && (
              <td>
                <div className="actions">
                  <EditAndDelete
                    name={expense.description}
                    onEdit={expense.installment ? undefined : () => actions.onEdit(expense)}
                    onDelete={() => actions.onDelete(expense)}
                  />
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function billOf({ creditCardName, billingMonth }: Expense): string | null {
  return creditCardName && billingMonth && `${creditCardName}, fatura de ${formatMonth(billingMonth)}`;
}
