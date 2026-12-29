import { api } from "../api/client";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { formatMoney } from "../lib/format";

interface Props {
  planId: string;
  description: string;
  count: number;
  totalAmount: number;
  onRemoved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function DeletePlanDialog({ planId, description, count, totalAmount, onRemoved, onClose }: Props) {
  return (
    <ConfirmDelete
      title="Excluir parcelamento?"
      doneMessage="Parcelamento excluído."
      remove={() => api.installmentPlans.remove(planId)}
      onRemoved={onRemoved}
      onClose={onClose}
    >
      As {count} parcelas de {description}, no total de {formatMoney(totalAmount)}, serão excluídas, inclusive as de outros meses.
    </ConfirmDelete>
  );
}
