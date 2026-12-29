import { createContext, useContext } from "react";
import type { User } from "./api/types";

interface SessionValue {
  user: User;
  onExpired: () => void;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession só funciona com a pessoa dentro do painel.");
  }
  return session;
}
