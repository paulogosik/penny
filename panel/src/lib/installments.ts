import type { InstallmentPlan } from "../api/types";

export function billedCount({ installments }: Pick<InstallmentPlan, "installments">, month: string): number {
  return installments.filter(({ billingMonth }) => billingMonth !== null && billingMonth.slice(0, 7) <= month).length;
}

export function describeBilled(billed: number, count: number): string {
  if (billed === 0) {
    return "Nenhuma parcela entrou em fatura ainda";
  }
  if (billed === count) {
    return "Todas já entraram em fatura";
  }
  return `${billed} de ${count} já ${billed === 1 ? "entrou" : "entraram"} em fatura`;
}
