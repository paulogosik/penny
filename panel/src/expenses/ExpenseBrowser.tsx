import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api/client";
import type { CreditCard, Expense, ExpenseCategory } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Loaded } from "../components/Loaded";
import { Loading } from "../components/Loading";
import { MonthNav } from "../components/MonthNav";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { DeletePlanDialog } from "../installments/DeletePlanDialog";
import { formatDate, formatMoney } from "../lib/format";
import { currentMonth, isMonth, monthRange } from "../lib/month";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useSession } from "../session";
import { ExpenseDialog } from "./ExpenseDialog";
import { ExpenseFilters } from "./ExpenseFilters";
import { ExpenseTable } from "./ExpenseTable";
import { Pager } from "./Pager";

interface Props {
  categories: ExpenseCategory[];
  cards: CreditCard[];
}

type Changes = Partial<Record<"mes" | "categoria" | "cartao" | "pagina", string | null>>;

export function ExpenseBrowser({ categories, cards }: Props) {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();

  const today = currentMonth(user.timezone);
  const requestedMonth = params.get("mes") ?? "";
  const month = isMonth(requestedMonth) ? requestedMonth : today;
  const categoryId = knownId(categories, params.get("categoria"));
  const creditCardId = knownId(cards, params.get("cartao"));
  const page = pageNumber(params.get("pagina"));
  const filtered = categoryId !== null || creditCardId !== null;

  const query = { ...monthRange(month), categoryId, creditCardId, page: page - 1 };
  const list = useLoad(JSON.stringify(query), (signal) => api.expenses.list(query, signal));
  const actions = useActions<Expense>(list.reload);
  const lastPage = list.loading ? null : (list.data?.totalPages ?? null);

  function change(changes: Changes, replace = false) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("pagina");
        for (const [name, value] of Object.entries(changes)) {
          if (value === null) {
            next.delete(name);
          } else {
            next.set(name, value);
          }
        }
        return next;
      },
      { replace },
    );
  }

  function act(changes: Changes) {
    actions.clearNotice();
    change(changes);
  }

  const toPage = (number: number): Changes => ({ pagina: number === 1 ? null : String(number) });

  useEffect(() => {
    if (lastPage && page > lastPage) {
      change(toPage(lastPage), true);
    }
  }, [lastPage, page]);

  return (
    <>
      <MonthNav month={month} isCurrent={month === today} onChange={(mes) => act({ mes })} />
      <ExpenseFilters
        categories={categories}
        cards={cards}
        categoryId={categoryId}
        creditCardId={creditCardId}
        onCategory={(categoria) => act({ categoria })}
        onCard={(cartao) => act({ cartao })}
        onClear={() => act({ categoria: null, cartao: null })}
        onCreate={actions.create}
      />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(data) => (
          <Results label="Gastos do mês" busy={list.loading}>
            {data.totalElements === 0 ? (
              <NoExpenses filtered={filtered} />
            ) : data.content.length === 0 ? (
              <Loading />
            ) : (
              <>
                <p className="count">{data.totalElements === 1 ? "1 gasto" : `${data.totalElements} gastos`}</p>
                <ExpenseTable label="Gastos" expenses={data.content} actions={{ onEdit: actions.edit, onDelete: actions.remove }} />
                <Pager page={data.page + 1} totalPages={data.totalPages} disabled={list.loading} onChange={(next) => act(toPage(next))} />
              </>
            )}
          </Results>
        )}
      </Loaded>
      {(actions.creating || actions.editing) && (
        <ExpenseDialog
          expense={actions.editing}
          categories={categories}
          cards={cards}
          month={month}
          onSaved={actions.onSaved}
          onClose={actions.onClose}
        />
      )}
      {actions.deleting && <DeleteExpense expense={actions.deleting} onRemoved={actions.onRemoved} onClose={actions.onClose} />}
    </>
  );
}

interface DeleteProps {
  expense: Expense;
  onRemoved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

function DeleteExpense({ expense, onRemoved, onClose }: DeleteProps) {
  const { id, description, amount, occurredOn, installment } = expense;
  if (installment) {
    return (
      <DeletePlanDialog
        planId={installment.planId}
        description={description}
        count={installment.count}
        totalAmount={installment.totalAmount}
        onRemoved={onRemoved}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDelete
      title="Excluir gasto?"
      doneMessage="Gasto excluído."
      remove={() => api.expenses.remove(id)}
      onRemoved={onRemoved}
      onClose={onClose}
    >
      {description}, {formatMoney(amount)}, em {formatDate(occurredOn)}. Não dá para desfazer.
    </ConfirmDelete>
  );
}

function NoExpenses({ filtered }: { filtered: boolean }) {
  if (filtered) {
    return <Empty title="Nenhum gasto com esses filtros." />;
  }
  return <Empty title="Nenhum gasto neste mês.">Mande uma mensagem ao bot, como “uber ontem 23,50”, ou crie um aqui.</Empty>;
}

function knownId(options: { id: string }[], id: string | null): string | null {
  return options.some((option) => option.id === id) ? id : null;
}

function pageNumber(value: string | null): number {
  return value !== null && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}
