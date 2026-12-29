import { useId } from "react";

export interface Option {
  id: string;
  name: string;
  archived: boolean;
}

interface Props {
  label: string;
  value: string | null;
  options: Option[];
  archivedLabel: string;
  empty?: string;
  onChange: (id: string | null) => void;
}

export function SelectField({ label, value, options, archivedLabel, empty, onChange }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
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
