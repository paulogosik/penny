import { useState } from "react";
import { api } from "../api/client";
import type { ExpenseCategory } from "../api/types";
import { Loaded } from "../components/Loaded";
import { Notice, type NoticeContent } from "../components/Notice";
import { formatMoney } from "../lib/format";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { CategoryDialog } from "./CategoryDialog";
import { DeleteCategoryDialog } from "./DeleteCategoryDialog";

type Open = { action: "create" } | { action: "edit" | "delete"; category: ExpenseCategory };

export function CategoriesPage() {
  useTitle("Categorias");
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const list = useLoad("categorias", (signal) => api.expenseCategories(false, signal));

  function start(next: Open) {
    setNotice(null);
    setOpen(next);
  }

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

  return (
    <>
      <div className="heading">
        <h1>Categorias</h1>
        <button type="button" className="button primary" onClick={() => start({ action: "create" })}>
          Nova categoria
        </button>
      </div>
      <Notice content={notice} />
      <Loaded load={list}>
        {(categories) => (
          <section className="panel results" aria-label="Lista de categorias" aria-busy={list.loading}>
            <ul className="categories" aria-label="Categorias">
              {categories.map((category) => (
                <li key={category.id}>
                  <p className="row-name">{category.name}</p>
                  <p className="details">
                    <span>{category.monthlyBudget === null ? "Sem orçamento" : `${formatMoney(category.monthlyBudget)} por mês`}</span>
                    {category.fallback && <span>Usada quando nenhuma outra serve</span>}
                  </p>
                  <div className="actions">
                    <button type="button" className="link" aria-label={`Editar ${category.name}`} onClick={() => start({ action: "edit", category })}>
                      Editar
                    </button>
                    {!category.fallback && (
                      <button
                        type="button"
                        className="link"
                        aria-label={`Excluir ${category.name}`}
                        onClick={() => start({ action: "delete", category })}
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Loaded>
      {open?.action === "create" && <CategoryDialog category={null} onDone={(text) => finish(text, false)} onClose={close} />}
      {open?.action === "edit" && <CategoryDialog category={open.category} onDone={(text) => finish(text, false)} onClose={close} />}
      {open?.action === "delete" && <DeleteCategoryDialog category={open.category} onDone={(text) => finish(text, true)} onClose={close} />}
    </>
  );
}
