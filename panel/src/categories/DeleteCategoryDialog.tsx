import { api } from "../api/client";
import type { ExpenseCategory } from "../api/types";
import { FormDialog } from "../components/FormDialog";

interface Props {
  category: ExpenseCategory;
  onDone: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function DeleteCategoryDialog({ category, onDone, onClose }: Props) {
  async function remove() {
    await api.deleteExpenseCategory(category.id);
    onDone("Categoria excluída.");
  }

  return (
    <FormDialog title="Excluir categoria?" confirmLabel="Excluir" busyLabel="Excluindo…" danger onConfirm={remove} onClose={onClose}>
      {() => (
        <p>
          A IA deixa de usar {category.name}, e o orçamento dela sai do resumo quando não há gastos no mês. Os gastos já lançados continuam com ela.
        </p>
      )}
    </FormDialog>
  );
}
