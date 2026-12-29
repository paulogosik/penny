import { useState } from "react";
import { api } from "../api/client";
import type { IncomeCategory } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { requiredText } from "../lib/validate";

interface Props {
  category: IncomeCategory | null;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function IncomeCategoryDialog({ category, onSaved, onClose }: Props) {
  const [name, setName] = useState(category?.name ?? "");

  async function save() {
    const input = { name: requiredText("name", name, "Digite um nome."), color: category?.color ?? null };
    if (category) {
      await api.incomeCategories.update(category.id, input);
      onSaved("Categoria de renda atualizada.");
    } else {
      await api.incomeCategories.create(input);
      onSaved("Categoria de renda criada.");
    }
  }

  return (
    <FormDialog
      title={category ? "Editar categoria de renda" : "Nova categoria de renda"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!category}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => <TextField label="Nome" name="name" maxLength={50} value={name} invalid={invalid === "name"} onChange={setName} />}
    </FormDialog>
  );
}
