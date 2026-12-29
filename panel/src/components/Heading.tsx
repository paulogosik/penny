interface Props {
  level: 1 | 2;
  title: string;
  action?: { label: string; onClick: () => void };
}

export function Heading({ level, title, action }: Props) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <div className="heading">
      <Title>{title}</Title>
      {action && (
        <button type="button" className="button primary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
