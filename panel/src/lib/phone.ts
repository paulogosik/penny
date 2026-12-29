const ALLOWED = /^\+?[\d\s().-]+$/;
const INTERNATIONAL = /^[1-9]\d{7,14}$/;
const BRAZIL = /^55[1-9]\d{9,10}$/;
const BRAZIL_PARTS = /^\+55(\d{2})(\d{4,5})(\d{4})$/;

export function toE164(input: string): string | null {
  const trimmed = input.trim();
  if (!ALLOWED.test(trimmed)) {
    return null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    const valid = digits.startsWith("55") ? BRAZIL.test(digits) : INTERNATIONAL.test(digits);
    return valid ? `+${digits}` : null;
  }
  const national = digits.replace(/^0/, "");
  const withCountry = national.length > 11 ? national : `55${national}`;
  return BRAZIL.test(withCountry) ? `+${withCountry}` : null;
}

export function formatPhone(e164: string): string {
  return e164.replace(BRAZIL_PARTS, "+55 ($1) $2-$3");
}
