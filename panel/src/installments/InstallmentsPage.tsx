import { api } from "../api/client";
import type { InstallmentPlan } from "../api/types";
import { CoinBadge } from "../components/CoinBadge";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatDate, formatMoney, formatMonth } from "../lib/format";
import { billedCount, describeBilled } from "../lib/installments";
import { currentMonth } from "../lib/month";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { useSession } from "../session";
import { DeletePlanDialog } from "./DeletePlanDialog";
import "./installments.css";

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
  const { user } = useSession();
  const lastBill = installments.at(-1)?.billingMonth;
  const billed = billedCount(plan, currentMonth(user.timezone));

  return (
    <Item
      name={description}
      media={<CoinBadge name={plan.categoryName} />}
      details={[
        plan.categoryName,
        plan.creditCardName,
        formatDate(plan.purchasedOn),
        lastBill && `${installmentsCount} parcelas, a última na fatura de ${formatMonth(lastBill)}`,
      ]}
      amount={plan.totalAmount}
      actions={<EditAndDelete name={description} onDelete={onDelete} />}
    >
      <div className="coin-row">
        <span className="coin-strip" data-dense={installmentsCount > 24} aria-hidden="true">
          {installments.map(({ id }, index) => (
            <span key={id} data-billed={index < billed} style={{ "--order": index }} />
          ))}
        </span>
        <p className="hint">{describeBilled(billed, installmentsCount)}</p>
      </div>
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
