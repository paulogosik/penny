import { useEffect, useRef } from "react";

export interface NoticeContent {
  text: string;
  focus: boolean;
}

export function Notice({ content }: { content: NoticeContent | null }) {
  const element = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (content?.focus) {
      element.current?.focus();
    }
  }, [content]);

  return (
    <p className="notice" role="status" tabIndex={-1} ref={element}>
      {content?.text}
    </p>
  );
}
