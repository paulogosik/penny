import { useState } from "react";
import { api } from "../api/client";
import type { IncomeCategory, RecurringIncome } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { IncomeCategoryField, requiredIncomeCategory } from "../incomes/IncomeCategoryField";
import { ScheduleFields } from "./ScheduleFields";
import { useSchedule } from "./useSchedule";

interface Props {
  rule: RecurringIncome | null;
  categories: IncomeCategory[];
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function FixedIncomeDialog({ rule, categories, onSaved, onClose }: Props) {
  const schedule = useSchedule(rule);
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? null);

  async function save() {
    const input = { ...schedule.validate(), categoryId: requiredIncomeCategory(categoryId, categories) };
    if (rule) {
      await api.recurringIncomes.update(rule.id, input);
      onSaved("Renda fixa atualizada.");
    } else {
      await api.recurringIncomes.create(input);
      onSaved("Renda fixa criada.");
    }
  }

  return (
    <FormDialog
      title={rule ? "Editar renda fixa" : "Nova renda fixa"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!rule}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <ScheduleFields schedule={schedule} invalid={invalid} editing={rule !== null}>
          <IncomeCategoryField item={rule} categories={categories} value={categoryId} invalid={invalid} onChange={setCategoryId} />
        </ScheduleFields>
      )}
    </FormDialog>
  );
}
