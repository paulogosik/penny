import { useEffect, useState } from "react";

interface Props {
  sentAt: number | null;
  disabled: boolean;
  onClick: () => void;
}

const WAIT_MS = 60_000;

export function ResendButton({ sentAt, disabled, onClick }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const remaining = sentAt === null ? 0 : Math.ceil((sentAt + WAIT_MS - now) / 1000);
  const waiting = remaining > 0;

  useEffect(() => {
    if (!waiting) {
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  return (
    <button type="button" className="link" disabled={disabled || waiting} onClick={onClick}>
      {waiting ? `Enviar outro código em ${remaining} s` : "Enviar outro código"}
    </button>
  );
}
