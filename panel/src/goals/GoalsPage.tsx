import { api } from "../api/client";
import type { Goal } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatDate, formatMoney } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { GoalDialog } from "./GoalDialog";

export function GoalsPage() {
  useTitle("Metas");
  const list = useLoad("metas", (signal) => api.goals.list(signal));
  const actions = useActions<Goal>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={1} title="Metas" action={{ label: "Nova meta", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(goals) => (
          <Results label="Lista de metas" busy={list.loading}>
            {goals.length === 0 ? (
              <Empty title="Nenhuma meta." />
            ) : (
              <Items label="Metas">
                {goals.map((goal) => (
                  <Item
                    key={goal.id}
                    name={goal.name}
                    details={[
                      `${formatMoney(goal.savedAmount)} de ${formatMoney(goal.targetAmount)}`,
                      goal.achievedAt ? "Meta alcançada" : `Faltam ${formatMoney(goal.targetAmount - goal.savedAmount)}`,
                      goal.targetDate && `Até ${formatDate(goal.targetDate)}`,
                    ]}
                    actions={<EditAndDelete name={goal.name} onEdit={() => actions.edit(goal)} onDelete={() => actions.remove(goal)} />}
                  >
                    <Progress goal={goal} />
                  </Item>
                ))}
              </Items>
            )}
          </Results>
        )}
      </Loaded>
      {(actions.creating || actions.editing) && <GoalDialog goal={actions.editing} onSaved={actions.onSaved} onClose={actions.onClose} />}
      {deleting && (
        <ConfirmDelete
          title="Excluir meta?"
          doneMessage="Meta excluída."
          remove={() => api.goals.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.name}, com {formatMoney(deleting.savedAmount)} guardados. Não dá para desfazer.
        </ConfirmDelete>
      )}
    </>
  );
}

function Progress({ goal: { name, progressPercent } }: { goal: Goal }) {
  return (
    <div
      className="meter"
      role="meter"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={Math.max(100, progressPercent)}
      aria-valuenow={progressPercent}
    >
      <span className="measure" data-testid="medida" style={{ width: `${Math.min(100, progressPercent)}%` }} />
    </div>
  );
}
