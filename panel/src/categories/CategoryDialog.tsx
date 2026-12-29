import { useState } from "react";
import { api } from "../api/client";
import type { ExpenseCategory } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { formatAmount } from "../lib/money";
import { optionalAmount, requiredText } from "../lib/validate";

interface Props {
  category: ExpenseCategory | null;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function CategoryDialog({ category, onSaved, onClose }: Props) {
  const [name, setName] = useState(category?.name ?? "");
  const [budget, setBudget] = useState(category?.monthlyBudget == null ? "" : formatAmount(category.monthlyBudget));

  async function save() {
    const input = {
      name: requiredText("name", name, "Digite um nome."),
      color: category?.color ?? null,
      monthlyBudget: optionalAmount("budget", budget),
    };
    if (category) {
      await api.expenseCategories.update(category.id, input);
      onSaved("Categoria atualizada.");
    } else {
      await api.expenseCategories.create(input);
      onSaved("Categoria criada.");
    }
  }

  return (
    <FormDialog
      title={category ? "Editar categoria" : "Nova categoria"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!category}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <>
          <TextField
            label="Nome"
            name="name"
            maxLength={50}
            value={name}
            invalid={invalid === "name"}
            hint="A IA usa este nome para classificar seus gastos."
            onChange={setName}
          />
          <TextField
            label="Orçamento por mês"
            name="budget"
            inputMode="decimal"
            value={budget}
            invalid={invalid === "budget"}
            hint="Opcional. Deixe vazio para não acompanhar."
            onChange={setBudget}
          />
        </>
      )}
    </FormDialog>
  );
}
