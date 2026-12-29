import type { DailyTotal } from "../api/types";
import { addMonths, formatMoney, formatMonth } from "./format";
import { monthRange } from "./month";

export interface Pace {
  day: number;
  current: number[];
  previous: number[];
  difference: number | null;
}

const cents = (value: number) => Math.round(value * 100) / 100;
const daysIn = (month: string) => Number(monthRange(month).to.slice(8));
const monthName = (month: string) => formatMonth(month).split(" ")[0] ?? "";

export function cumulative(days: DailyTotal[], length: number): number[] {
  const byDay = new Map(days.map(({ date, total }) => [Number(date.slice(8)), total]));
  let sum = 0;
  return Array.from({ length }, (_, index) => {
    sum = cents(sum + (byDay.get(index + 1) ?? 0));
    return sum;
  });
}

export function paceOf(month: string, today: string, daily: DailyTotal[], previousDaily: DailyTotal[]): Pace {
  const current = cumulative(daily, daysIn(month));
  const previous = cumulative(previousDaily, daysIn(addMonths(month, -1)));
  const thisMonth = today.slice(0, 7);
  const day = month === thisMonth ? Number(today.slice(8)) : month < thisMonth ? current.length : 0;
  const comparable = day > 0 && previousDaily.length > 0;
  const before = day === current.length ? previous.length : Math.min(day, previous.length);
  return {
    day,
    current,
    previous,
    difference: comparable ? cents((current[day - 1] ?? 0) - (previous[before - 1] ?? 0)) : null,
  };
}

export function describePace(month: string, { day, current, difference }: Pace): { amount: number | null; text: string } {
  const before = monthName(addMonths(month, -1));
  if (day === 0) {
    return { amount: null, text: `Já lançado para ${monthName(month)}` };
  }
  if (difference === null) {
    return { amount: null, text: `Sem gastos em ${before} para comparar` };
  }
  const whole = day === current.length;
  if (difference === 0) {
    return { amount: null, text: whole ? `Igual a ${before}` : `Igual ao mesmo dia de ${before}` };
  }
  const direction = difference < 0 ? "a menos" : "a mais";
  return { amount: Math.abs(difference), text: whole ? `${direction} que em ${before}` : `${direction} que no mesmo dia de ${before}` };
}

export function paceSentence(month: string, pace: Pace): string {
  const { amount, text } = describePace(month, pace);
  return amount === null ? text : `${formatMoney(amount)} ${text}`;
}
