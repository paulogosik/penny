import { api } from "../api/client";
import type { ExpenseCategory } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Results } from "../components/Results";
import { formatMoney } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { CategoryDialog } from "./CategoryDialog";

export function ExpenseCategories() {
  const list = useLoad("categorias de gasto", (signal) => api.expenseCategories.list(false, signal));
  const actions = useActions<ExpenseCategory>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={1} title="Categorias" action={{ label: "Nova categoria", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(categories) => (
          <Results label="Lista de categorias" busy={list.loading}>
            <Items label="Categorias">
              {categories.map((category) => (
                <Item
                  key={category.id}
                  name={category.name}
                  details={[
                    category.monthlyBudget === null ? "Sem orçamento" : `${formatMoney(category.monthlyBudget)} por mês`,
                    category.fallback && "Usada quando nenhuma outra serve",
                  ]}
                  actions={
                    category.fallback ? (
                      <button type="button" className="link" aria-label={`Editar ${category.name}`} onClick={() => actions.edit(category)}>
                        Editar
                      </button>
                    ) : (
                      <EditAndDelete name={category.name} onEdit={() => actions.edit(category)} onDelete={() => actions.remove(category)} />
                    )
                  }
                />
              ))}
            </Items>
          </Results>
        )}
      </Loaded>
      {(actions.creating || actions.editing) && (
        <CategoryDialog category={actions.editing} onSaved={actions.onSaved} onClose={actions.onClose} />
      )}
      {deleting && (
        <ConfirmDelete
          title="Excluir categoria?"
          doneMessage="Categoria excluída."
          remove={() => api.expenseCategories.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          A IA deixa de usar {deleting.name}, e o orçamento dela sai do resumo quando não há gastos no mês. Os gastos já lançados continuam com ela.
        </ConfirmDelete>
      )}
    </>
  );
}
