import { Link } from "react-router";
import { api } from "../api/client";
import type { CreditCard } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { EditAndDelete, Item, Items } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { formatMoney } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { CardDialog } from "./CardDialog";

export function CardsPage() {
  useTitle("Cartões");
  const list = useLoad("cartões", (signal) => api.creditCards.list(false, signal));
  const actions = useActions<CreditCard>(list.reload);
  const { deleting } = actions;

  return (
    <>
      <Heading level={1} title="Cartões" action={{ label: "Novo cartão", onClick: actions.create }} />
      <Notice content={actions.notice} />
      <Loaded load={list}>
        {(cards) => (
          <Results label="Lista de cartões" busy={list.loading}>
            {cards.length === 0 ? (
              <Empty title="Nenhum cartão cadastrado." />
            ) : (
              <Items label="Cartões">
                {cards.map((card) => (
                  <Item
                    key={card.id}
                    name={card.name}
                    details={[
                      `Fecha dia ${card.closingDay}, vence dia ${card.dueDay}`,
                      card.creditLimit === null ? "Sem limite informado" : `Limite de ${formatMoney(card.creditLimit)}`,
                    ]}
                    actions={
                      <>
                        <Link className="link" to={`/cartoes/${card.id}`} aria-label={`Ver fatura de ${card.name}`}>
                          Ver fatura
                        </Link>
                        <EditAndDelete name={card.name} onEdit={() => actions.edit(card)} onDelete={() => actions.remove(card)} />
                      </>
                    }
                  />
                ))}
              </Items>
            )}
          </Results>
        )}
      </Loaded>
      {(actions.creating || actions.editing) && <CardDialog card={actions.editing} onSaved={actions.onSaved} onClose={actions.onClose} />}
      {deleting && (
        <ConfirmDelete
          title="Excluir cartão?"
          doneMessage="Cartão excluído."
          remove={() => api.creditCards.remove(deleting.id)}
          onRemoved={actions.onRemoved}
          onClose={actions.onClose}
        >
          {deleting.name} deixa de aparecer para novos gastos. Os gastos já lançados continuam nele.
        </ConfirmDelete>
      )}
    </>
  );
}
