import { api } from "../api/client";
import type { Goal } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { Tank } from "../components/Tank";
import { formatDate, formatMoney } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { GoalDialog } from "./GoalDialog";
import "./goals.css";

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
          <Results label="Lista de metas" busy={list.loading} bare={goals.length > 0}>
            {goals.length === 0 ? (
              <Empty title="Nenhuma meta." />
            ) : (
              <Items label="Metas" look="tiles">
                {goals.map((goal) => (
                  <Item
                    key={goal.id}
                    name={goal.name}
                    media={<Progress goal={goal} />}
                    details={[
                      `${formatMoney(goal.savedAmount)} de ${formatMoney(goal.targetAmount)}`,
                      goal.achievedAt ? "Meta alcançada" : `Faltam ${formatMoney(goal.targetAmount - goal.savedAmount)}`,
                      goal.targetDate && `Até ${formatDate(goal.targetDate)}`,
                    ]}
                    actions={<EditAndDelete name={goal.name} onEdit={() => actions.edit(goal)} onDelete={() => actions.remove(goal)} />}
                  />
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

function Progress({ goal: { name, savedAmount, targetAmount, progressPercent, achievedAt } }: { goal: Goal }) {
  return (
    <Tank
      label={name}
      description={`${formatMoney(savedAmount)} de ${formatMoney(targetAmount)}`}
      percent={progressPercent}
      level={achievedAt ? "done" : "ok"}
    >
      <span className="goal-percent" data-testid="percentual" data-percent={achievedAt ? Math.floor(progressPercent) : Math.min(99, Math.floor(progressPercent))} />
    </Tank>
  );
}
