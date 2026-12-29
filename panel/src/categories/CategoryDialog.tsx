import { useState } from "react";
import { api } from "../api/client";
import type { ExpenseCategory } from "../api/types";
import { FieldError, FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { MAX_AMOUNT, formatAmount, parseMoney } from "../lib/money";

interface Props {
  category: ExpenseCategory | null;
  onDone: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function CategoryDialog({ category, onDone, onClose }: Props) {
  const [name, setName] = useState(category?.name ?? "");
  const [budget, setBudget] = useState(() => (category?.monthlyBudget == null ? "" : formatAmount(category.monthlyBudget)));

  async function save() {
    if (!name.trim()) {
      throw new FieldError("name", "Digite um nome.");
    }
    const monthlyBudget = budget.trim() ? parseMoney(budget) : null;
    if (budget.trim() && monthlyBudget === null) {
      throw new FieldError("budget", "Digite um valor como 500,00 ou deixe vazio.");
    }
    if (monthlyBudget !== null && monthlyBudget > MAX_AMOUNT) {
      throw new FieldError("budget", "Esse valor é alto demais.");
    }
    const input = { name: name.trim(), color: category?.color ?? null, monthlyBudget };
    if (category) {
      await api.updateExpenseCategory(category.id, input);
      onDone("Categoria atualizada.");
    } else {
      await api.createExpenseCategory(input);
      onDone("Categoria criada.");
    }
  }

  return (
    <FormDialog
      title={category ? "Editar categoria" : "Nova categoria"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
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
