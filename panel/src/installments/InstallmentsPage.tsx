import { api } from "../api/client";
import type { InstallmentPlan } from "../api/types";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatDate, formatMoney, formatMonth } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { DeletePlanDialog } from "./DeletePlanDialog";

export function InstallmentsPage() {
  useTitle("Parcelamentos");
  const list = useLoad("parcelamentos", (signal) => api.installmentPlans.list(signal));
  const actions = useActions<InstallmentPlan>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={1} title="Parcelamentos" />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(plans) => (
          <Results label="Lista de parcelamentos" busy={list.loading}>
            {plans.length === 0 ? (
              <Empty title="Nenhuma compra parcelada.">Para criar uma, use “Novo gasto” em Gastos e informe as parcelas.</Empty>
            ) : (
              <Items label="Parcelamentos">
                {plans.map((plan) => (
                  <Plan key={plan.id} plan={plan} onDelete={() => actions.remove(plan)} />
                ))}
              </Items>
            )}
          </Results>
        )}
      </Loaded>
      {deleting && (
        <DeletePlanDialog
          planId={deleting.id}
          description={deleting.description}
          count={deleting.installmentsCount}
          totalAmount={deleting.totalAmount}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        />
      )}
    </>
  );
}

function Plan({ plan, onDelete }: { plan: InstallmentPlan; onDelete: () => void }) {
  const { description, installments, installmentsCount } = plan;
  const lastBill = installments.at(-1)?.billingMonth;

  return (
    <Item
      name={description}
      details={[
        plan.categoryName,
        plan.creditCardName,
        formatDate(plan.purchasedOn),
        lastBill && `${installmentsCount} parcelas, a última na fatura de ${formatMonth(lastBill)}`,
      ]}
      amount={plan.totalAmount}
      actions={<EditAndDelete name={description} onDelete={onDelete} />}
    >
      <details>
        <summary>Ver parcelas de {description}</summary>
        <ol aria-label={`Parcelas de ${description}`}>
          {installments.map(({ id, amount, billingMonth, installment }) => (
            <li key={id}>
              <span>
                {installment?.number} de {installmentsCount}
              </span>
              <span>{billingMonth && formatMonth(billingMonth)}</span>
              <span>{formatMoney(amount)}</span>
            </li>
          ))}
        </ol>
      </details>
    </Item>
  );
}
