import { Penny } from "../penny/Penny";

export function Loading() {
  return (
    <div className="mascot-message">
      <Penny mood="thinking" size={112} />
      <p role="status">Carregando…</p>
    </div>
  );
}
