interface Props {
  message: string;
  onRetry: () => void;
}

export function Failure({ message, onRetry }: Props) {
  return (
    <div className="failure">
      <p role="alert">{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}
