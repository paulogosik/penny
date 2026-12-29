export const MAX_AMOUNT = 9_999_999_999.99;

const BRAZILIAN = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;
const PLAIN_DECIMAL = /^\d+\.\d{1,2}$/;

const amount = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function parseMoney(input: string): number | null {
  const value = input.replace(/^\s*R\$/, "").trim();
  if (BRAZILIAN.test(value)) {
    return Number(value.replaceAll(".", "").replace(",", "."));
  }
  return PLAIN_DECIMAL.test(value) ? Number(value) : null;
}

export function formatAmount(value: number): string {
  return amount.format(value);
}
