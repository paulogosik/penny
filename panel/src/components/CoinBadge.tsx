import { categoryIcon, toneOf } from "../lib/categoryIcon";
import "./coin-badge.css";

export function CoinBadge({ name }: { name: string }) {
  const Icon = categoryIcon(name);
  return (
    <span className="coin-badge" data-tone={toneOf(name)} aria-hidden="true">
      <Icon size={20} strokeWidth={2.3} />
    </span>
  );
}
