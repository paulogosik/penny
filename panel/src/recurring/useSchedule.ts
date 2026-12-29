import { useState } from "react";
import type { RecurringIncome } from "../api/types";
import { formatAmount } from "../lib/money";
import { currentDay } from "../lib/month";
import { FieldError, requiredAmount, requiredDate, requiredDay, requiredText } from "../lib/validate";
import { useSession } from "../session";

export function useSchedule(rule: RecurringIncome | null) {
  const { user } = useSession();
  const [values, setValues] = useState({
    description: rule?.description ?? "",
    amount: rule ? formatAmount(rule.amount) : "",
    dayOfMonth: rule ? String(rule.dayOfMonth) : "",
    startsOn: rule?.startsOn ?? currentDay(user.timezone),
    endsOn: rule?.endsOn ?? "",
    active: rule?.active ?? true,
  });

  return {
    values,
    change: (changes: Partial<typeof values>) => setValues((current) => ({ ...current, ...changes })),
    validate() {
      const startsOn = requiredDate("startsOn", values.startsOn);
      if (values.endsOn && values.endsOn < startsOn) {
        throw new FieldError("endsOn", "A data de fim não pode ser anterior à de início.");
      }
      return {
        description: requiredText("description", values.description, "Digite uma descrição."),
        amount: requiredAmount("amount", values.amount),
        dayOfMonth: requiredDay("dayOfMonth", values.dayOfMonth),
        startsOn,
        endsOn: values.endsOn || null,
        active: values.active,
      };
    },
  };
}

export type Schedule = ReturnType<typeof useSchedule>;
