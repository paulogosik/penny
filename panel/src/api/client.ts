import type { Dashboard, User } from "./types";

const TIMEOUT_MS = 30_000;
const UNAVAILABLE_MESSAGE = "Não consegui falar com o servidor. Tente de novo em instantes.";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface Options {
  body?: unknown;
  signal?: AbortSignal | undefined;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : UNAVAILABLE_MESSAGE;
}

function unavailable(): ApiError {
  return new ApiError(0, "SERVER_UNAVAILABLE", UNAVAILABLE_MESSAGE);
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw unavailable();
  }
}

function toApiError(status: number, text: string): ApiError {
  const body = parse(text);
  if (typeof body !== "object" || body === null || !("code" in body) || !("message" in body)) {
    return unavailable();
  }
  const { code, message } = body;
  if (typeof code !== "string" || typeof message !== "string") {
    return unavailable();
  }
  const fields = "fields" in body && typeof body.fields === "object" && body.fields !== null ? Object.values(body.fields) : [];
  const firstField: unknown = code === "VALIDATION_ERROR" ? fields[0] : undefined;
  return new ApiError(status, code, typeof firstField === "string" ? firstField : message);
}

async function send(method: string, path: string, { body, signal }: Options): Promise<{ response: Response; text: string }> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(path, {
      method,
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal,
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    return { response, text: await response.text() };
  } catch {
    signal?.throwIfAborted();
    throw unavailable();
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(method: string, path: string, options: Options = {}): Promise<T> {
  const { response, text } = await send(method, path, options);
  if (!response.ok) {
    throw toApiError(response.status, text);
  }
  return (response.status === 204 ? undefined : parse(text)) as T;
}

export const api = {
  me: (signal?: AbortSignal) => request<User>("GET", "/api/me", { signal }),
  requestCode: async (phoneNumber: string): Promise<void> => {
    await request("POST", "/api/auth/code", { body: { phoneNumber } });
  },
  verifyCode: (phoneNumber: string, code: string) => request<User>("POST", "/api/auth/verify", { body: { phoneNumber, code } }),
  logout: () => request<void>("POST", "/api/auth/logout"),
  dashboard: (month: string | null, signal?: AbortSignal) =>
    request<Dashboard>("GET", month === null ? "/api/dashboard" : `/api/dashboard?month=${encodeURIComponent(month)}`, { signal }),
};
