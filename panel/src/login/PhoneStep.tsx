import { type FormEvent, useEffect, useState } from "react";
import { ApiError, api, errorMessage } from "../api/client";
import type { Mood } from "../lib/mood";
import { toE164 } from "../lib/phone";

interface Props {
  onMood: (mood: Mood) => void;
  notice: string | null;
  input: string;
  onInput: (input: string) => void;
  onCodeSent: (phoneNumber: string) => void;
  onHasCode: (phoneNumber: string) => void;
}

interface Failure {
  message: string;
  rateLimitedPhone: string | null;
}

export function PhoneStep({ onMood, notice, input, onInput, onCodeSent, onHasCode }: Props) {
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => onMood(sending ? "thinking" : failure ? "worried" : "happy"), [sending, failure]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const phoneNumber = toE164(input);
    if (phoneNumber === null) {
      setFailure({ message: "Digite o DDD e o número, como (11) 98765-4321.", rateLimitedPhone: null });
      return;
    }
    setSending(true);
    setFailure(null);
    try {
      await api.requestCode(phoneNumber);
      onCodeSent(phoneNumber);
    } catch (error) {
      const rateLimited = error instanceof ApiError && error.code === "LOGIN_CODE_RATE_LIMITED";
      setFailure({ message: errorMessage(error), rateLimitedPhone: rateLimited ? phoneNumber : null });
      setSending(false);
    }
  }

  const rateLimitedPhone = failure?.rateLimitedPhone ?? null;

  return (
    <form className="step" onSubmit={submit} noValidate>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <h1>Entrar no painel</h1>
      <p className="lead">Use o telefone que você compartilhou com o bot. Você recebe um código no Telegram, sem precisar de senha.</p>
      <div className="field">
        <label htmlFor="phone">Telefone</label>
        <input
          id="phone"
          type="tel"
          autoComplete="tel"
          placeholder="(11) 98765-4321"
          value={input}
          onChange={(event) => {
            onInput(event.target.value);
            setFailure(null);
          }}
          aria-invalid={failure !== null}
          aria-describedby="phone-hint"
        />
        <p id="phone-hint" className="hint">
          Fora do Brasil, comece com + e o código do país.
        </p>
      </div>
      {failure && (
        <p className="error" role="alert">
          {failure.message}
        </p>
      )}
      <button type="submit" className="button primary" disabled={sending}>
        {sending ? "Enviando…" : "Receber código"}
      </button>
      {rateLimitedPhone && (
        <button type="button" className="button" onClick={() => onHasCode(rateLimitedPhone)}>
          Já tenho um código
        </button>
      )}
    </form>
  );
}
