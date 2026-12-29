import { useState } from "react";
import { api } from "../api/client";
import type { Goal } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { formatAmount } from "../lib/money";
import { optionalAmount, requiredAmount, requiredText } from "../lib/validate";

interface Props {
  goal: Goal | null;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function GoalDialog({ goal, onSaved, onClose }: Props) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? formatAmount(goal.targetAmount) : "");
  const [saved, setSaved] = useState(goal ? formatAmount(goal.savedAmount) : "");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");

  async function save() {
    const input = {
      name: requiredText("name", name, "Digite um nome."),
      targetAmount: requiredAmount("targetAmount", target),
      savedAmount: optionalAmount("savedAmount", saved) ?? 0,
      targetDate: targetDate || null,
    };
    if (goal) {
      await api.goals.update(goal.id, input);
      onSaved("Meta atualizada.");
    } else {
      await api.goals.create(input);
      onSaved("Meta criada.");
    }
  }

  return (
    <FormDialog
      title={goal ? "Editar meta" : "Nova meta"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!goal}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <>
          <TextField label="Nome" name="name" maxLength={100} value={name} invalid={invalid === "name"} onChange={setName} />
          <div className="pair">
            <TextField
              label="Valor da meta"
              name="targetAmount"
              inputMode="decimal"
              value={target}
              invalid={invalid === "targetAmount"}
              onChange={setTarget}
            />
            <TextField
              label="Já guardado"
              name="savedAmount"
              inputMode="decimal"
              value={saved}
              invalid={invalid === "savedAmount"}
              onChange={setSaved}
            />
          </div>
          <TextField
            label="Data"
            name="targetDate"
            type="date"
            max="9999-12-31"
            value={targetDate}
            invalid={false}
            hint="Opcional."
            onChange={setTargetDate}
          />
        </>
      )}
    </FormDialog>
  );
}
