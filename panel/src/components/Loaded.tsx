import type { ReactNode } from "react";
import type { Load } from "../lib/useLoad";
import { Failure } from "./Failure";
import { Loading } from "./Loading";

interface Props<T> {
  load: Load<T>;
  onRetry?: () => void;
  children: (data: T) => ReactNode;
}

export function Loaded<T>({ load, onRetry = load.reload, children }: Props<T>) {
  if (load.data !== null) {
    return children(load.data);
  }
  if (load.loading || load.error === null) {
    return <Loading />;
  }
  return <Failure message={load.error} onRetry={onRetry} />;
}
