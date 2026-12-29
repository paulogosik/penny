import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api/client";
import type { CreditCard, Expense, ExpenseCategory } from "../api/types";
import { Loaded } from "../components/Loaded";
import { Loading } from "../components/Loading";
import { MonthNav } from "../components/MonthNav";
import { Notice, type NoticeContent } from "../components/Notice";
import { currentMonth, isMonth, monthRange } from "../lib/month";
import { useLoad } from "../lib/useLoad";
import { useSession } from "../session";
import { DeleteExpenseDialog } from "./DeleteExpenseDialog";
import { EditExpenseDialog } from "./EditExpenseDialog";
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
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [open, setOpen] = useState<{ action: "edit" | "delete"; expense: Expense } | null>(null);

  const today = currentMonth(user.timezone);
  const requestedMonth = params.get("mes") ?? "";
  const month = isMonth(requestedMonth) ? requestedMonth : today;
  const categoryId = knownId(categories, params.get("categoria"));
  const creditCardId = knownId(cards, params.get("cartao"));
  const page = pageNumber(params.get("pagina"));
  const filtered = categoryId !== null || creditCardId !== null;

  const query = { ...monthRange(month), categoryId, creditCardId, page: page - 1 };
  const list = useLoad(JSON.stringify(query), (signal) => api.expenses(query, signal));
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
    setNotice(null);
    change(changes);
  }

  const toPage = (number: number): Changes => ({ pagina: number === 1 ? null : String(number) });

  useEffect(() => {
    if (lastPage && page > lastPage) {
      change(toPage(lastPage), true);
    }
  }, [lastPage, page]);

  function finish(text: string, focus: boolean) {
    setOpen(null);
    setNotice({ text, focus });
    list.reload();
  }

  function close(mayHaveChanged: boolean) {
    setOpen(null);
    if (mayHaveChanged) {
      list.reload();
    }
  }

  function start(action: "edit" | "delete", expense: Expense) {
    setNotice(null);
    setOpen({ action, expense });
  }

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
      />
      <Notice content={notice} />
      <Loaded load={list}>
        {(data) => (
          <section className="panel results" aria-label="Gastos do mês" aria-busy={list.loading}>
            {data.totalElements === 0 ? (
              <Empty filtered={filtered} />
            ) : data.content.length === 0 ? (
              <Loading />
            ) : (
              <>
                <p className="count">{data.totalElements === 1 ? "1 gasto" : `${data.totalElements} gastos`}</p>
                <ExpenseTable
                  expenses={data.content}
                  onEdit={(expense) => start("edit", expense)}
                  onDelete={(expense) => start("delete", expense)}
                />
                <Pager page={data.page + 1} totalPages={data.totalPages} disabled={list.loading} onChange={(next) => act(toPage(next))} />
              </>
            )}
          </section>
        )}
      </Loaded>
      {open?.action === "edit" && (
        <EditExpenseDialog
          expense={open.expense}
          categories={categories}
          cards={cards}
          month={month}
          onDone={(text) => finish(text, false)}
          onClose={close}
        />
      )}
      {open?.action === "delete" && <DeleteExpenseDialog expense={open.expense} onDone={(text) => finish(text, true)} onClose={close} />}
    </>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  if (filtered) {
    return (
      <div className="empty">
        <p>Nenhum gasto com esses filtros.</p>
      </div>
    );
  }
  return (
    <div className="empty">
      <p>Nenhum gasto neste mês.</p>
      <p>Mande uma mensagem ao bot, como “uber ontem 23,50”, e ele aparece aqui.</p>
    </div>
  );
}

function knownId(options: { id: string }[], id: string | null): string | null {
  return options.some((option) => option.id === id) ? id : null;
}

function pageNumber(value: string | null): number {
  return value !== null && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}
