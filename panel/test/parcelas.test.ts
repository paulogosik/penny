import { describe, expect, test } from "vitest";
import { billedCount, describeBilled } from "../src/lib/installments";
import { parcelamento } from "./support/dados";

describe("andamento do parcelamento", () => {
  const fone = parcelamento("Fone", [10, 10, 10]);

  test("conta as parcelas cuja fatura já chegou, incluindo a do mês atual", () => {
    const meses = fone.installments.map(({ billingMonth }) => billingMonth!);
    expect(meses).toEqual(["2027-02-01", "2027-03-01", "2027-04-01"]);
    expect(billedCount(fone, "2027-01")).toBe(0);
    expect(billedCount(fone, "2027-02")).toBe(1);
    expect(billedCount(fone, "2027-03")).toBe(2);
    expect(billedCount(fone, "2028-01")).toBe(3);
  });

  test("a frase acompanha o andamento", () => {
    expect(describeBilled(0, 3)).toBe("Nenhuma parcela entrou em fatura ainda");
    expect(describeBilled(1, 3)).toBe("1 de 3 já entrou em fatura");
    expect(describeBilled(2, 3)).toBe("2 de 3 já entraram em fatura");
    expect(describeBilled(3, 3)).toBe("Todas já entraram em fatura");
  });
});
