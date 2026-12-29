import { useState } from "react";
import { api } from "../api/client";
import type { Income, IncomeCategory } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { formatMonth } from "../lib/format";
import { formatAmount } from "../lib/money";
import { currentDay } from "../lib/month";
import { requiredAmount, requiredDate, requiredText } from "../lib/validate";
import { useSession } from "../session";
import { IncomeCategoryField, requiredIncomeCategory } from "./IncomeCategoryField";

interface Props {
  income: Income | null;
  categories: IncomeCategory[];
  month: string;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function IncomeDialog({ income, categories, month, onSaved, onClose }: Props) {
  const { user } = useSession();
  const [description, setDescription] = useState(income?.description ?? "");
  const [amount, setAmount] = useState(income ? formatAmount(income.amount) : "");
  const [receivedOn, setReceivedOn] = useState(income?.receivedOn ?? currentDay(user.timezone));
  const [categoryId, setCategoryId] = useState(income?.categoryId ?? null);

  async function save() {
    const input = {
      description: requiredText("description", description, "Digite uma descrição."),
      amount: requiredAmount("amount", amount),
      receivedOn: requiredDate("receivedOn", receivedOn),
      categoryId: requiredIncomeCategory(categoryId, categories),
    };
    const place = receivedOn.slice(0, 7) === month ? null : formatMonth(receivedOn.slice(0, 7));
    if (income) {
      await api.incomes.update(income.id, input);
      onSaved(place ? `Renda atualizada. Agora ela aparece em ${place}.` : "Renda atualizada.");
    } else {
      await api.incomes.create(input);
      onSaved(place ? `Renda criada. Ela aparece em ${place}.` : "Renda criada.");
    }
  }

  return (
    <FormDialog
      title={income ? "Editar renda" : "Nova renda"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!income}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <>
          <TextField
            label="Descrição"
            name="description"
            maxLength={200}
            value={description}
            invalid={invalid === "description"}
            onChange={setDescription}
          />
          <div className="pair">
            <TextField label="Valor" name="amount" inputMode="decimal" value={amount} invalid={invalid === "amount"} onChange={setAmount} />
            <TextField
              label="Data"
              name="receivedOn"
              type="date"
              max="9999-12-31"
              value={receivedOn}
              invalid={invalid === "receivedOn"}
              onChange={setReceivedOn}
            />
          </div>
          <IncomeCategoryField item={income} categories={categories} value={categoryId} invalid={invalid} onChange={setCategoryId} />
        </>
      )}
    </FormDialog>
  );
}
