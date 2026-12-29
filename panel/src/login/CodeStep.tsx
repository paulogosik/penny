import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, api, errorMessage } from "../api/client";
import type { User } from "../api/types";
import type { Mood } from "../lib/mood";
import { formatPhone } from "../lib/phone";
import { ResendButton } from "./ResendButton";

interface Props {
  onMood: (mood: Mood) => void;
  phoneNumber: string;
  justSent: boolean;
  onLogin: (user: User) => void;
  onChangePhone: () => void;
}

const CODE_LENGTH = 6;

export function CodeStep({ onMood, phoneNumber, justSent, onLogin, onChangePhone }: Props) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"verifying" | "resending" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [sentAt, setSentAt] = useState(() => (justSent ? Date.now() : null));
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => onMood(busy ? "thinking" : error ? "worried" : "happy"), [busy, error]);

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy("verifying");
    setError(null);
    setResent(false);
    try {
      onLogin(await api.verifyCode(phoneNumber, code));
    } catch (e) {
      if (e instanceof ApiError && e.code === "INVALID_LOGIN_CODE") {
        setCode("");
        field.current?.focus();
      }
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  async function resend() {
    setBusy("resending");
    setError(null);
    setResent(false);
    try {
      await api.requestCode(phoneNumber);
      setCode("");
      setResent(true);
      setSentAt(Date.now());
      field.current?.focus();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <form className="step" onSubmit={verify} noValidate>
      <h1>Digite o código</h1>
      <p className="lead">
        {justSent || resent ? "Enviamos 6 números para o seu Telegram, na conta com o telefone " : "Use os 6 números que você recebeu no Telegram, na conta com o telefone "}
        <strong className="phone">{formatPhone(phoneNumber)}</strong>. O código vale por 5 minutos.
      </p>
      <div className="field">
        <label htmlFor="code">Código</label>
        <input
          id="code"
          ref={field}
          className="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
          aria-invalid={error !== null}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="notice" role="status" hidden={!resent}>
        {resent && "Enviamos um código novo. O anterior não vale mais."}
      </p>
      <button type="submit" className="button primary" disabled={busy !== null || code.length !== CODE_LENGTH}>
        {busy === "verifying" ? "Entrando…" : "Entrar"}
      </button>
      <div className="alternatives">
        <ResendButton key={sentAt} sentAt={sentAt} disabled={busy !== null} onClick={resend} />
        <button type="button" className="link" disabled={busy !== null} onClick={onChangePhone}>
          Trocar número
        </button>
      </div>
    </form>
  );
}
