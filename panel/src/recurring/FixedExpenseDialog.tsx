import { useState } from "react";
import { api } from "../api/client";
import type { CreditCard, ExpenseCategory, RecurringExpense } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { SelectField } from "../components/SelectField";
import { selectable } from "../lib/options";
import { requiredChoice } from "../lib/validate";
import { ScheduleFields } from "./ScheduleFields";
import { useSchedule } from "./useSchedule";

interface Props {
  rule: RecurringExpense | null;
  categories: ExpenseCategory[];
  cards: CreditCard[];
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function FixedExpenseDialog({ rule, categories, cards, onSaved, onClose }: Props) {
  const schedule = useSchedule(rule);
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? null);
  const [creditCardId, setCreditCardId] = useState(rule?.creditCardId ?? null);

  async function save() {
    const input = { ...schedule.validate(), categoryId: requiredChoice("categoryId", categoryId), creditCardId };
    if (rule) {
      await api.recurringExpenses.update(rule.id, input);
      onSaved("Gasto fixo atualizado.");
    } else {
      await api.recurringExpenses.create(input);
      onSaved("Gasto fixo criado.");
    }
  }

  return (
    <FormDialog
      title={rule ? "Editar gasto fixo" : "Novo gasto fixo"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!rule}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <ScheduleFields schedule={schedule} invalid={invalid} editing={rule !== null}>
          <SelectField
            label="Categoria"
            name="categoryId"
            invalid={invalid === "categoryId"}
            value={categoryId}
            {...(rule ? {} : { empty: "Escolha uma categoria" })}
            options={selectable(categories, rule?.categoryId ?? null, rule?.categoryName ?? null)}
            archivedLabel="removida"
            onChange={setCategoryId}
          />
          <SelectField
            label="Cartão"
            value={creditCardId}
            empty="Sem cartão"
            options={selectable(cards, rule?.creditCardId ?? null, rule?.creditCardName ?? null)}
            archivedLabel="removido"
            onChange={setCreditCardId}
          />
        </ScheduleFields>
      )}
    </FormDialog>
  );
}
