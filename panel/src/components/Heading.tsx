import { Plus } from "lucide-react";

interface Props {
  level: 1 | 2;
  title: string;
  action?: { label: string; onClick: () => void };
}

export function Heading({ level, title, action }: Props) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <div className="heading">
      <Title>{title}</Title>
      {action && <CreateButton {...action} />}
    </div>
  );
}

export function CreateButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="button primary create" onClick={onClick}>
      <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
      {label}
    </button>
  );
}
