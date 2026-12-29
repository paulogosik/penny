import { useState } from "react";
import type { NoticeContent } from "../components/Notice";

type Open<T> = { action: "create" } | { action: "edit" | "delete"; item: T };

export function useActions<T>(reload: () => void) {
  const [open, setOpen] = useState<Open<T> | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  function start(next: Open<T>) {
    setNotice(null);
    setOpen(next);
  }

  function finish(content: NoticeContent) {
    setOpen(null);
    setNotice(content);
    reload();
  }

  return {
    notice,
    creating: open?.action === "create",
    editing: open?.action === "edit" ? open.item : null,
    deleting: open?.action === "delete" ? open.item : null,
    create: () => start({ action: "create" }),
    edit: (item: T) => start({ action: "edit", item }),
    remove: (item: T) => start({ action: "delete", item }),
    clearNotice: () => setNotice(null),
    onSaved: (text: string) => finish({ text, focus: false }),
    onRemoved: (text: string) => finish({ text, focus: true }),
    onClose: (mayHaveChanged: boolean) => {
      setOpen(null);
      if (mayHaveChanged) {
        reload();
      }
    },
  };
}
