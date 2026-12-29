import { useState } from "react";
import { api } from "../api/client";
import type { CreditCard } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { TextField } from "../components/TextField";
import { formatAmount } from "../lib/money";
import { optionalAmount, requiredDay, requiredText } from "../lib/validate";

interface Props {
  card: CreditCard | null;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function CardDialog({ card, onSaved, onClose }: Props) {
  const [name, setName] = useState(card?.name ?? "");
  const [closingDay, setClosingDay] = useState(card ? String(card.closingDay) : "");
  const [dueDay, setDueDay] = useState(card ? String(card.dueDay) : "");
  const [creditLimit, setCreditLimit] = useState(card?.creditLimit == null ? "" : formatAmount(card.creditLimit));

  async function save() {
    const input = {
      name: requiredText("name", name, "Digite um nome."),
      closingDay: requiredDay("closingDay", closingDay),
      dueDay: requiredDay("dueDay", dueDay),
      creditLimit: optionalAmount("creditLimit", creditLimit),
    };
    if (card) {
      await api.creditCards.update(card.id, input);
      onSaved("Cartão atualizado.");
    } else {
      await api.creditCards.create(input);
      onSaved("Cartão criado.");
    }
  }

  return (
    <FormDialog
      title={card ? "Editar cartão" : "Novo cartão"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!card}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <>
          <TextField label="Nome" name="name" maxLength={50} value={name} invalid={invalid === "name"} onChange={setName} />
          <div className="pair">
            <TextField
              label="Dia do fechamento"
              name="closingDay"
              inputMode="numeric"
              value={closingDay}
              invalid={invalid === "closingDay"}
              onChange={setClosingDay}
            />
            <TextField
              label="Dia do vencimento"
              name="dueDay"
              inputMode="numeric"
              value={dueDay}
              invalid={invalid === "dueDay"}
              onChange={setDueDay}
            />
          </div>
          <TextField
            label="Limite"
            name="creditLimit"
            inputMode="decimal"
            value={creditLimit}
            invalid={invalid === "creditLimit"}
            hint="Opcional."
            onChange={setCreditLimit}
          />
          {card && <p className="hint">Gastos já lançados continuam na fatura em que estavam.</p>}
        </>
      )}
    </FormDialog>
  );
}
