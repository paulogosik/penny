const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

export function formatMoney(value: number): string {
  return money.format(value);
}

export function formatDate(isoDate: string): string {
  return isoDate.split("-").reverse().join("/");
}

function firstDay(month: string, delta = 0): Date {
  const [year = 0, number = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + delta, 1));
}

export function formatMonth(month: string): string {
  return monthName.format(firstDay(month));
}

export function addMonths(month: string, delta: number): string {
  return firstDay(month, delta).toISOString().slice(0, 7);
}

export function formatShare(part: number, whole: number): string {
  const percent = (part / whole) * 100;
  return percent > 0 && percent < 1 ? "< 1%" : `${Math.round(percent)}%`;
}
