import { api } from "../api/client";
import type { Expense } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { formatDate, formatMoney } from "../lib/format";

interface Props {
  expense: Expense;
  onDone: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function DeleteExpenseDialog({ expense, onDone, onClose }: Props) {
  const { id, description, amount, occurredOn, installment } = expense;

  async function remove() {
    if (installment) {
      await api.deleteInstallmentPlan(installment.planId);
      onDone("Parcelamento excluído.");
    } else {
      await api.deleteExpense(id);
      onDone("Gasto excluído.");
    }
  }

  return (
    <FormDialog
      title={installment ? "Excluir parcelamento?" : "Excluir gasto?"}
      confirmLabel="Excluir"
      busyLabel="Excluindo…"
      danger
      onConfirm={remove}
      onClose={onClose}
    >
      {() =>
        installment ? (
          <p>
            As {installment.count} parcelas de {description}, no total de {formatMoney(installment.totalAmount)}, serão excluídas, inclusive as de
            outros meses.
          </p>
        ) : (
          <p>
            {description}, {formatMoney(amount)}, em {formatDate(occurredOn)}. Não dá para desfazer.
          </p>
        )
      }
    </FormDialog>
  );
}
