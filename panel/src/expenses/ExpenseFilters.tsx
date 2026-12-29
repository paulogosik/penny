import type { CreditCard, ExpenseCategory } from "../api/types";
import { SelectField } from "../components/SelectField";

interface Props {
  categories: ExpenseCategory[];
  cards: CreditCard[];
  categoryId: string | null;
  creditCardId: string | null;
  onCategory: (id: string | null) => void;
  onCard: (id: string | null) => void;
  onClear: () => void;
  onCreate: () => void;
}

export function ExpenseFilters({ categories, cards, categoryId, creditCardId, onCategory, onCard, onClear, onCreate }: Props) {
  return (
    <div className="filters">
      <SelectField
        label="Categoria"
        value={categoryId}
        empty="Todas as categorias"
        options={activeFirst(categories)}
        archivedLabel="removida"
        onChange={onCategory}
      />
      {cards.length > 0 && (
        <SelectField
          label="Cartão"
          value={creditCardId}
          empty="Todos os cartões"
          options={activeFirst(cards)}
          archivedLabel="removido"
          onChange={onCard}
        />
      )}
      {(categoryId !== null || creditCardId !== null) && (
        <button type="button" className="link" onClick={onClear}>
          Limpar filtros
        </button>
      )}
      <button type="button" className="button primary" onClick={onCreate}>
        Novo gasto
      </button>
    </div>
  );
}

function activeFirst<T extends { archived: boolean }>(options: T[]): T[] {
  return [...options.filter((option) => !option.archived), ...options.filter((option) => option.archived)];
}
