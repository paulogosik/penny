import { Penny } from "../penny/Penny";

interface Props {
  message: string;
  onRetry: () => void;
}

export function Failure({ message, onRetry }: Props) {
  return (
    <div className="mascot-message">
      <Penny mood="worried" size={132} />
      <p role="alert">{message}</p>
      <button type="button" className="button primary" onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}
