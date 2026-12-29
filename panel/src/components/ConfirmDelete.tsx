import type { ReactNode } from "react";
import { FormDialog } from "./FormDialog";

interface Props {
  title: string;
  doneMessage: string;
  remove: () => Promise<void>;
  onRemoved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
  children: ReactNode;
}

export function ConfirmDelete({ title, doneMessage, remove, onRemoved, onClose, children }: Props) {
  async function confirm() {
    await remove();
    onRemoved(doneMessage);
  }

  return (
    <FormDialog title={title} confirmLabel="Excluir" busyLabel="Excluindo…" danger onConfirm={confirm} onClose={onClose}>
      {() => <p>{children}</p>}
    </FormDialog>
  );
}
