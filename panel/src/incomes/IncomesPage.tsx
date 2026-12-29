import { api } from "../api/client";
import type { Income } from "../api/types";
import { CoinBadge } from "../components/CoinBadge";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { CreateButton } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { MonthNav } from "../components/MonthNav";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatDate, formatMoney } from "../lib/format";
import { monthRange } from "../lib/month";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useMonth } from "../lib/useMonth";
import { useTitle } from "../lib/useTitle";
import { IncomeDialog } from "./IncomeDialog";

export function IncomesPage() {
  useTitle("Rendas");
  const { month, isCurrent, setMonth } = useMonth();
  const list = useLoad(month, async (signal) => {
    const { from, to } = monthRange(month);
    const [incomes, categories] = await Promise.all([api.incomes.list(from, to, signal), api.incomeCategories.list(true, signal)]);
    return { incomes, categories };
  });
  const actions = useActions<Income>(list.reload);
  const { deleting } = actions;

  function changeMonth(next: string | null) {
    actions.clearNotice();
    setMonth(next);
  }

  return (
    <>
      <MonthNav month={month} isCurrent={isCurrent} onChange={changeMonth} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {({ incomes, categories }) => (
          <>
            <Results label="Rendas do mês" busy={list.loading}>
              <div className="results-bar">
                {incomes.length > 0 && <p className="count">{incomes.length === 1 ? "1 renda" : `${incomes.length} rendas`}</p>}
                <CreateButton label="Nova renda" onClick={actions.create} />
              </div>
              {incomes.length === 0 ? (
                <Empty title="Nenhuma renda neste mês." />
              ) : (
                <Items label="Rendas">
                  {incomes.map((income) => (
                    <Item
                      key={income.id}
                      media={<CoinBadge name={income.categoryName} />}
                      name={income.description}
                      details={[income.categoryName, income.recurringIncomeId && "Renda fixa", formatDate(income.receivedOn)]}
                      amount={income.amount}
                      actions={<EditAndDelete name={income.description} onEdit={() => actions.edit(income)} onDelete={() => actions.remove(income)} />}
                    />
                  ))}
                </Items>
              )}
            </Results>
            {(actions.creating || actions.editing) && (
              <IncomeDialog
                income={actions.editing}
                categories={categories}
                month={month}
                onSaved={actions.onSaved}
                onClose={actions.onClose}
              />
            )}
          </>
        )}
      </Loaded>
      {deleting && (
        <ConfirmDelete
          title="Excluir renda?"
          doneMessage="Renda excluída."
          remove={() => api.incomes.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.description}, {formatMoney(deleting.amount)}, em {formatDate(deleting.receivedOn)}. Não dá para desfazer.
        </ConfirmDelete>
      )}
    </>
  );
}
