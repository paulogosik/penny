import type { RecurringIncome } from "../api/types";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function DayStrip({ rules, tone }: { rules: RecurringIncome[]; tone: "income" | "expense" }) {
  const days = new Set(rules.filter(({ active }) => active).map(({ dayOfMonth }) => dayOfMonth));
  return (
    <div className="day-strip" data-tone={tone} aria-hidden="true">
      {DAYS.map((day) => (
        <span key={day} data-day={day} data-on={days.has(day)} style={{ "--order": day }} />
      ))}
    </div>
  );
}
