import { useState } from "react";
import { api } from "../api/client";
import type { CreditCard, Expense, ExpenseCategory } from "../api/types";
import { FieldError, FormDialog } from "../components/FormDialog";
import { type Option, SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { formatMonth } from "../lib/format";
import { MAX_AMOUNT, formatAmount, parseMoney } from "../lib/money";

interface Props {
  expense: Expense;
  categories: ExpenseCategory[];
  cards: CreditCard[];
  month: string;
  onDone: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function EditExpenseDialog({ expense, categories, cards, month, onDone, onClose }: Props) {
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(formatAmount(expense.amount));
  const [occurredOn, setOccurredOn] = useState(expense.occurredOn);
  const [categoryId, setCategoryId] = useState<string | null>(expense.categoryId);
  const [creditCardId, setCreditCardId] = useState(expense.creditCardId);

  async function save() {
    if (!description.trim()) {
      throw new FieldError("description", "Digite uma descrição.");
    }
    const value = parseMoney(amount);
    if (!value) {
      throw new FieldError("amount", "Digite um valor como 45,90.");
    }
    if (value > MAX_AMOUNT) {
      throw new FieldError("amount", "Esse valor é alto demais.");
    }
    if (!occurredOn) {
      throw new FieldError("occurredOn", "Escolha uma data.");
    }
    await api.updateExpense(expense.id, {
      categoryId: categoryId ?? expense.categoryId,
      amount: value,
      description: description.trim(),
      occurredOn,
      creditCardId,
    });
    const newMonth = occurredOn.slice(0, 7);
    onDone(newMonth === month ? "Gasto atualizado." : `Gasto atualizado. Agora ele aparece em ${formatMonth(newMonth)}.`);
  }

  return (
    <FormDialog title="Editar gasto" confirmLabel="Salvar" busyLabel="Salvando…" onConfirm={save} onClose={onClose}>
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
              name="occurredOn"
              type="date"
              max="9999-12-31"
              value={occurredOn}
              invalid={invalid === "occurredOn"}
              onChange={setOccurredOn}
            />
          </div>
          <SelectField
            label="Categoria"
            value={categoryId}
            options={available(categories, expense.categoryId, expense.categoryName)}
            archivedLabel="removida"
            onChange={setCategoryId}
          />
          <SelectField
            label="Cartão"
            value={creditCardId}
            empty="Sem cartão"
            options={available(cards, expense.creditCardId, expense.creditCardName)}
            archivedLabel="removido"
            onChange={setCreditCardId}
          />
        </>
      )}
    </FormDialog>
  );
}

function available(options: Option[], currentId: string | null, currentName: string | null): Option[] {
  const offered = options.filter((option) => !option.archived || option.id === currentId);
  if (currentId === null || offered.some((option) => option.id === currentId)) {
    return offered;
  }
  return [...offered, { id: currentId, name: currentName ?? "", archived: false }];
}
