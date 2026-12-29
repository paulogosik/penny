import { Link } from "react-router";
import { api } from "../api/client";
import type { CreditCard } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { Heading } from "../components/Heading";
import { Details, EditAndDelete } from "../components/Items";
import { Loaded } from "../components/Loaded";
import { Notice } from "../components/Notice";
import { Empty, Results } from "../components/Results";
import { Tilt } from "../components/Tilt";
import { formatMoney } from "../lib/format";
import { useActions } from "../lib/useActions";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { CardDialog } from "./CardDialog";
import "./cards.css";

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
          <Results label="Lista de cartões" busy={list.loading} bare={cards.length > 0}>
            {cards.length === 0 ? (
              <Empty title="Nenhum cartão cadastrado." />
            ) : (
              <ul className="plastics" aria-label="Cartões">
                {cards.map((card, index) => (
                  <li key={card.id} style={{ "--order": index }}>
                    <Tilt className="plastic">
                      <p className="row-name">{card.name}</p>
                      <span className="chip" aria-hidden="true" />
                      <Details
                        values={[
                          card.creditLimit === null ? "Sem limite informado" : `Limite de ${formatMoney(card.creditLimit)}`,
                          `Fecha dia ${card.closingDay}, vence dia ${card.dueDay}`,
                        ]}
                      />
                    </Tilt>
                    <div className="actions">
                      <Link className="button" to={`/cartoes/${card.id}`} aria-label={`Ver fatura de ${card.name}`}>
                        Ver fatura
                      </Link>
                      <EditAndDelete name={card.name} onEdit={() => actions.edit(card)} onDelete={() => actions.remove(card)} />
                    </div>
                  </li>
                ))}
              </ul>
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
