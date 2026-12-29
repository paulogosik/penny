import type { ReactNode } from "react";
import { TextField } from "../components/TextField";
import type { Schedule } from "./useSchedule";

interface Props {
  schedule: Schedule;
  invalid: string | null;
  editing: boolean;
  children: ReactNode;
}

export function ScheduleFields({ schedule: { values, change }, invalid, editing, children }: Props) {
  return (
    <>
      <TextField
        label="Descrição"
        name="description"
        maxLength={200}
        value={values.description}
        invalid={invalid === "description"}
        onChange={(description) => change({ description })}
      />
      <div className="pair">
        <TextField
          label="Valor"
          name="amount"
          inputMode="decimal"
          value={values.amount}
          invalid={invalid === "amount"}
          onChange={(amount) => change({ amount })}
        />
        <TextField
          label="Dia do mês"
          name="dayOfMonth"
          inputMode="numeric"
          value={values.dayOfMonth}
          invalid={invalid === "dayOfMonth"}
          hint="Em meses mais curtos, vale o último dia."
          onChange={(dayOfMonth) => change({ dayOfMonth })}
        />
      </div>
      {children}
      <div className="pair">
        <TextField
          label="Começa em"
          name="startsOn"
          type="date"
          max="9999-12-31"
          value={values.startsOn}
          invalid={invalid === "startsOn"}
          onChange={(startsOn) => change({ startsOn })}
        />
        <TextField
          label="Termina em"
          name="endsOn"
          type="date"
          max="9999-12-31"
          value={values.endsOn}
          invalid={invalid === "endsOn"}
          hint="Opcional."
          onChange={(endsOn) => change({ endsOn })}
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={values.active} onChange={(event) => change({ active: event.target.checked })} />
        Lançar todo mês
      </label>
      {editing && <p className="hint">A mudança vale para os próximos lançamentos.</p>}
    </>
  );
}
