import { useEffect, useRef } from "react";
import { dropCoin } from "../lib/reactions";

export interface NoticeContent {
  text: string;
  focus: boolean;
}

export function Notice({ content }: { content: NoticeContent | null }) {
  const element = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!content) {
      return;
    }
    if (content.focus) {
      element.current?.focus();
    } else {
      dropCoin();
    }
  }, [content]);

  return (
    <p className="toast" role="status" tabIndex={-1} ref={element}>
      {content?.text}
    </p>
  );
}
