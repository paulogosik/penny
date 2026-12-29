import type { Expense } from "../api/types";
import { formatDate, formatMoney, formatMonth } from "../lib/format";

interface Props {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

export function ExpenseTable({ expenses, onEdit, onDelete }: Props) {
  return (
    <table className="expenses" aria-label="Gastos">
      <thead>
        <tr>
          <th scope="col">Gasto</th>
          <th scope="col">Data</th>
          <th scope="col">Valor</th>
          <th scope="col">Ações</th>
        </tr>
      </thead>
      <tbody>
        {expenses.map((expense) => (
          <tr key={expense.id}>
            <th scope="row">
              {expense.description}
              <span className="details">
                {details(expense).map((detail) => (
                  <span key={detail}>{detail}</span>
                ))}
              </span>
            </th>
            <td className="date">{formatDate(expense.occurredOn)}</td>
            <td className="amount">{formatMoney(expense.amount)}</td>
            <td className="actions">
              {!expense.installment && (
                <button type="button" className="link" aria-label={`Editar ${expense.description}`} onClick={() => onEdit(expense)}>
                  Editar
                </button>
              )}
              <button type="button" className="link" aria-label={`Excluir ${expense.description}`} onClick={() => onDelete(expense)}>
                Excluir
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function details({ categoryName, creditCardName, billingMonth, installment, recurringExpenseId }: Expense): string[] {
  return [
    categoryName,
    creditCardName && billingMonth && `${creditCardName}, fatura de ${formatMonth(billingMonth)}`,
    installment && `Parcela ${installment.number} de ${installment.count}`,
    recurringExpenseId && "Gasto fixo",
  ].filter((detail) => typeof detail === "string");
}
