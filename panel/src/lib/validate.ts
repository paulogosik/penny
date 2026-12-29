import { MAX_AMOUNT, parseMoney } from "./money";

export class FieldError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = "FieldError";
    this.field = field;
  }
}

export function requiredText(field: string, value: string, message: string): string {
  const text = value.trim();
  if (!text) {
    throw new FieldError(field, message);
  }
  return text;
}

export function requiredAmount(field: string, input: string): number {
  const amount = parseMoney(input);
  if (!amount) {
    throw new FieldError(field, "Digite um valor como 45,90.");
  }
  return withinLimit(field, amount);
}

export function optionalAmount(field: string, input: string): number | null {
  if (!input.trim()) {
    return null;
  }
  const amount = parseMoney(input);
  if (amount === null) {
    throw new FieldError(field, "Digite um valor como 500,00 ou deixe vazio.");
  }
  return withinLimit(field, amount);
}

export function requiredInteger(field: string, input: string, max: number, message: string): number {
  const digits = input.trim();
  const number = Number(digits);
  if (!/^\d+$/.test(digits) || number < 1 || number > max) {
    throw new FieldError(field, message);
  }
  return number;
}

export function requiredDay(field: string, input: string): number {
  return requiredInteger(field, input, 31, "Digite um dia de 1 a 31.");
}

export function requiredDate(field: string, value: string): string {
  if (!value) {
    throw new FieldError(field, "Escolha uma data.");
  }
  return value;
}

export function requiredChoice(field: string, id: string | null, message = "Escolha uma categoria."): string {
  if (id === null) {
    throw new FieldError(field, message);
  }
  return id;
}

function withinLimit(field: string, amount: number): number {
  if (amount > MAX_AMOUNT) {
    throw new FieldError(field, "Esse valor é alto demais.");
  }
  return amount;
}
