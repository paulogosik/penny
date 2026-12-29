type Listener = () => void;

const listeners = new Set<Listener>();

export function onCoin(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dropCoin(): void {
  for (const listener of listeners) {
    listener();
  }
}
