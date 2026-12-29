import { useId } from "react";
import type { Option } from "../lib/options";

interface Props {
  label: string;
  name?: string;
  invalid?: boolean;
  value: string | null;
  options: Option[];
  archivedLabel: string;
  empty?: string;
  onChange: (id: string | null) => void;
}

export function SelectField({ label, name, invalid = false, value, options, archivedLabel, empty, onChange }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} aria-invalid={invalid} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
        {empty && <option value="">{empty}</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.archived ? `${option.name} (${archivedLabel})` : option.name}
          </option>
        ))}
      </select>
    </div>
  );
}
