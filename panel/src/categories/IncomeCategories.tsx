import { api } from "../api/client";
import type { IncomeCategory } from "../api/types";
import { CoinBadge } from "../components/CoinBadge";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { IncomeCategoryDialog } from "./IncomeCategoryDialog";

export function IncomeCategories() {
  const list = useLoad("categorias de renda", (signal) => api.incomeCategories.list(false, signal));
  const actions = useActions<IncomeCategory>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={2} title="Categorias de renda" action={{ label: "Nova categoria de renda", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(categories) => (
          <Results label="Lista de categorias de renda" busy={list.loading}>
            {categories.length === 0 ? (
              <Empty title="Nenhuma categoria de renda." />
            ) : (
              <Items label="Categorias de renda" look="tiles">
                {categories.map((category) => (
                  <Item
                    key={category.id}
                    name={category.name}
                    media={<CoinBadge name={category.name} />}
                    details={[]}
                    actions={<EditAndDelete name={category.name} onEdit={() => actions.edit(category)} onDelete={() => actions.remove(category)} />}
                  />
                ))}
              </Items>
            )}
          </Results>
        )}
      </Loaded>
      {(actions.creating || actions.editing) && (
        <IncomeCategoryDialog category={actions.editing} onSaved={actions.onSaved} onClose={actions.onClose} />
      )}
      {deleting && (
        <ConfirmDelete
          title="Excluir categoria de renda?"
          doneMessage="Categoria de renda excluída."
          remove={() => api.incomeCategories.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.name} deixa de aparecer para novas rendas. As rendas já lançadas continuam com ela.
        </ConfirmDelete>
      )}
    </>
  );
}
