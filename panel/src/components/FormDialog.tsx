import { type FormEvent, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { errorMessage, gotNoAnswer, isUnauthorized } from "../api/client";
import { FieldError } from "../lib/validate";
import { useSession } from "../session";

const NOT_CONFIRMED = "Não consegui confirmar se foi salvo. Feche e confira a lista antes de tentar de novo.";

interface Props {
  title: string;
  confirmLabel: string;
  busyLabel: string;
  danger?: boolean;
  creating?: boolean;
  onConfirm: () => Promise<void>;
  onClose: (mayHaveChanged: boolean) => void;
  children: (invalidField: string | null) => ReactNode;
}

interface Problem {
  message: string;
  field: string | null;
}

export function FormDialog({ title, confirmLabel, busyLabel, danger = false, creating = false, onConfirm, onClose, children }: Props) {
  const { onExpired } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [mayHaveChanged, setMayHaveChanged] = useState(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setProblem(null);
    try {
      await onConfirm();
    } catch (error) {
      if (isUnauthorized(error)) {
        onExpired();
        return;
      }
      setBusy(false);
      if (error instanceof FieldError) {
        setProblem({ message: error.message, field: error.field });
        form.querySelector<HTMLElement>(`[name="${error.field}"]`)?.focus();
        return;
      }
      setProblem({ message: creating && gotNoAnswer(error) ? NOT_CONFIRMED : errorMessage(error), field: null });
      setMayHaveChanged(true);
    }
  }

  function close() {
    if (busy) {
      if (!dialog.current?.open) {
        dialog.current?.showModal();
      }
      return;
    }
    onClose(mayHaveChanged);
  }

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) {
          close();
        }
      }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id={titleId}>{title}</h2>
        {children(problem?.field ?? null)}
        {problem && (
          <p className="error" role="alert">
            {problem.message}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" disabled={busy} onClick={close}>
            Cancelar
          </button>
          <button type="submit" className={danger ? "button danger" : "button primary"} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
