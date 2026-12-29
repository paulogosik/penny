import { api } from "../api/client";
import type { RecurringExpense, RecurringIncome } from "../api/types";
import { CoinBadge } from "../components/CoinBadge";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatDate } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { DayStrip } from "./DayStrip";
import { FixedExpenseDialog } from "./FixedExpenseDialog";
import { FixedIncomeDialog } from "./FixedIncomeDialog";
import "./recurring.css";

export function RecurringPage() {
  useTitle("Recorrentes");
  return (
    <>
      <Heading level={1} title="Recorrentes" />
      <FixedExpenses />
      <FixedIncomes />
    </>
  );
}

function schedule({ dayOfMonth, endsOn }: RecurringIncome): (string | null)[] {
  return [`Todo dia ${dayOfMonth}`, endsOn && `Até ${formatDate(endsOn)}`];
}

function FixedExpenses() {
  const list = useLoad("gastos fixos", async (signal) => {
    const [rules, categories, cards] = await Promise.all([
      api.recurringExpenses.list(signal),
      api.expenseCategories.list(true, signal),
      api.creditCards.list(true, signal),
    ]);
    return { rules, categories, cards };
  });
  const actions = useActions<RecurringExpense>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={2} title="Gastos fixos" action={{ label: "Novo gasto fixo", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {({ rules, categories, cards }) => (
          <>
            <Results label="Lista de gastos fixos" busy={list.loading}>
              {rules.length === 0 ? (
                <Empty title="Nenhum gasto fixo.">Aluguel, internet e assinaturas entram sozinhos todo mês.</Empty>
              ) : (
                <>
                  <DayStrip rules={rules} tone="expense" />
                  <Items label="Gastos fixos">
                    {rules.map((rule) => (
                      <Item
                        key={rule.id}
                        media={<CoinBadge name={rule.categoryName} />}
                        name={rule.description}
                        details={[rule.categoryName, rule.creditCardName, ...schedule(rule), !rule.active && "Pausado"]}
                        amount={rule.amount}
                        actions={<EditAndDelete name={rule.description} onEdit={() => actions.edit(rule)} onDelete={() => actions.remove(rule)} />}
                      />
                    ))}
                  </Items>
                </>
              )}
            </Results>
            {(actions.creating || actions.editing) && (
              <FixedExpenseDialog
                rule={actions.editing}
                categories={categories}
                cards={cards}
                onSaved={actions.onSaved}
                onClose={actions.onClose}
              />
            )}
          </>
        )}
      </Loaded>
      {deleting && (
        <ConfirmDelete
          title="Excluir gasto fixo?"
          doneMessage="Gasto fixo excluído."
          remove={() => api.recurringExpenses.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.description} deixa de entrar todo mês. Os lançamentos já feitos continuam.
        </ConfirmDelete>
      )}
    </>
  );
}

function FixedIncomes() {
  const list = useLoad("rendas fixas", async (signal) => {
    const [rules, categories] = await Promise.all([api.recurringIncomes.list(signal), api.incomeCategories.list(true, signal)]);
    return { rules, categories };
  });
  const actions = useActions<RecurringIncome>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={2} title="Rendas fixas" action={{ label: "Nova renda fixa", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {({ rules, categories }) => (
          <>
            <Results label="Lista de rendas fixas" busy={list.loading}>
              {rules.length === 0 ? (
                <Empty title="Nenhuma renda fixa.">Salário e aluguel recebido entram sozinhos todo mês.</Empty>
              ) : (
                <>
                  <DayStrip rules={rules} tone="income" />
                  <Items label="Rendas fixas">
                    {rules.map((rule) => (
                      <Item
                        key={rule.id}
                        media={<CoinBadge name={rule.categoryName} />}
                        name={rule.description}
                        details={[rule.categoryName, ...schedule(rule), !rule.active && "Pausada"]}
                        amount={rule.amount}
                        actions={<EditAndDelete name={rule.description} onEdit={() => actions.edit(rule)} onDelete={() => actions.remove(rule)} />}
                      />
                    ))}
                  </Items>
                </>
              )}
            </Results>
            {(actions.creating || actions.editing) && (
              <FixedIncomeDialog rule={actions.editing} categories={categories} onSaved={actions.onSaved} onClose={actions.onClose} />
            )}
          </>
        )}
      </Loaded>
      {deleting && (
        <ConfirmDelete
          title="Excluir renda fixa?"
          doneMessage="Renda fixa excluída."
          remove={() => api.recurringIncomes.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.description} deixa de entrar todo mês. Os lançamentos já feitos continuam.
        </ConfirmDelete>
      )}
    </>
  );
}
