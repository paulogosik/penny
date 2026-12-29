import { useEffect, useState } from "react";
import { errorMessage, isUnauthorized } from "../api/client";
import { useSession } from "../session";

interface Result<T> {
  key: string;
  attempt: number;
  data: T | null;
  error: string | null;
}

export interface Load<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Load<T> {
  const { onExpired } = useSession();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setResult({ key, attempt, data, error: null });
        }
      },
      (error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (isUnauthorized(error)) {
          onExpired();
          return;
        }
        setResult({ key, attempt, data: null, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [key, attempt]);

  return {
    data: result?.data ?? null,
    error: result?.error ?? null,
    loading: result?.key !== key || result.attempt !== attempt,
    reload: () => setAttempt((current) => current + 1),
  };
}
