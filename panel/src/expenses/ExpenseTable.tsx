import type { Expense } from "../api/types";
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
      <thead>
        <tr>
          <th scope="col">Gasto</th>
          <th scope="col">Data</th>
          <th scope="col">Valor</th>
          {actions && (
            <th scope="col" className="actions-heading">
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {expenses.map((expense) => (
          <tr key={expense.id}>
            <th scope="row">
              {expense.description}
              <Details
                values={[
                  expense.categoryName,
                  actions && billOf(expense),
                  expense.installment && `Parcela ${expense.installment.number} de ${expense.installment.count}`,
                  expense.recurringExpenseId && "Gasto fixo",
                ]}
              />
            </th>
            <td className="date">{formatDate(expense.occurredOn)}</td>
            <td className="amount">{formatMoney(expense.amount)}</td>
            {actions && (
              <td className="actions">
                <EditAndDelete
                  name={expense.description}
                  onEdit={expense.installment ? undefined : () => actions.onEdit(expense)}
                  onDelete={() => actions.onDelete(expense)}
                />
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
