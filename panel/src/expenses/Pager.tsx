interface Props {
  page: number;
  totalPages: number;
  disabled: boolean;
  onChange: (page: number) => void;
}

export function Pager({ page, totalPages, disabled, onChange }: Props) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <div className="pager">
      <button type="button" className="button" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
        Página anterior
      </button>
      <span>
        Página {page} de {totalPages}
      </span>
      <button type="button" className="button" disabled={disabled || page >= totalPages} onClick={() => onChange(page + 1)}>
        Próxima página
      </button>
    </div>
  );
}
