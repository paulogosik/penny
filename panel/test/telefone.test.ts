import { describe, expect, test } from "vitest";
import { formatPhone, toE164 } from "../src/lib/phone";

describe("telefone digitado → E.164", () => {
  test.each([
    ["celular com DDD", "11987654321", "+5511987654321"],
    ["fixo com DDD", "1132345678", "+551132345678"],
    ["com máscara", " (11) 98765-4321 ", "+5511987654321"],
    ["com pontos", "11.98765.4321", "+5511987654321"],
    ["zero de discagem antes do DDD", "011 98765-4321", "+5511987654321"],
    ["zero de discagem com fixo", "011 3234-5678", "+551132345678"],
    ["código do país sem o +, celular", "5511987654321", "+5511987654321"],
    ["código do país sem o +, fixo", "551132345678", "+551132345678"],
    ["DDD 55 não é código do país", "55 98765-4321", "+5555987654321"],
    ["DDD 55 com fixo", "55 3234-5678", "+555532345678"],
    ["DDD 55 com código do país", "5555987654321", "+5555987654321"],
    ["internacional do Brasil", "+55 (11) 98765-4321", "+5511987654321"],
    ["outro país", "+351 912 345 678", "+351912345678"],
    ["menor internacional aceito", "+12345678", "+12345678"],
    ["maior internacional aceito", "+123456789012345", "+123456789012345"],
  ])("%s", (_caso, digitado, esperado) => {
    expect(toE164(digitado)).toBe(esperado);
  });

  test.each([
    ["vazio", ""],
    ["só espaços", "   "],
    ["só o +", "+"],
    ["letras", "meu número"],
    ["letras no meio", "11 98765-432a"],
    ["sem DDD", "987654321"],
    ["zero na frente não vira DDD", "0987654321"],
    ["dígitos de menos", "119876543"],
    ["12 dígitos que não começam com 55", "119876543210"],
    ["dígitos de mais", "55119876543210"],
    ["DDD começando com zero depois do código", "+5501987654321"],
    ["Brasil sem o número completo", "+55 11 98765"],
    ["Brasil com dígitos de mais", "+55 11 98765-43210"],
    ["internacional curto demais", "+1234567"],
    ["internacional longo demais", "+1234567890123456"],
    ["internacional começando com zero", "+0351912345678"],
    ["+ no meio", "11+987654321"],
    ["dois +", "++5511987654321"],
  ])("recusa: %s", (_caso, digitado) => {
    expect(toE164(digitado)).toBeNull();
  });
});

describe("telefone na tela", () => {
  test.each([
    ["celular", "+5511987654321", "+55 (11) 98765-4321"],
    ["fixo", "+551132345678", "+55 (11) 3234-5678"],
    ["outro país", "+351912345678", "+351912345678"],
  ])("%s", (_caso, e164, esperado) => {
    expect(formatPhone(e164)).toBe(esperado);
  });
});
