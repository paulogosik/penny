import { useState } from "react";
import { api } from "../api/client";
import type { CreditCard, Expense, ExpenseCategory } from "../api/types";
import { FormDialog } from "../components/FormDialog";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { formatMonth } from "../lib/format";
import { formatAmount } from "../lib/money";
import { currentDay } from "../lib/month";
import { selectable } from "../lib/options";
import { requiredAmount, requiredChoice, requiredDate, requiredInteger, requiredText } from "../lib/validate";
import { useSession } from "../session";

const MAX_INSTALLMENTS = 99;

interface Props {
  expense: Expense | null;
  categories: ExpenseCategory[];
  cards: CreditCard[];
  month: string;
  onSaved: (message: string) => void;
  onClose: (mayHaveChanged: boolean) => void;
}

export function ExpenseDialog({ expense, categories, cards, month, onSaved, onClose }: Props) {
  const { user } = useSession();
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(expense ? formatAmount(expense.amount) : "");
  const [occurredOn, setOccurredOn] = useState(expense?.occurredOn ?? currentDay(user.timezone));
  const [categoryId, setCategoryId] = useState(expense?.categoryId ?? null);
  const [creditCardId, setCreditCardId] = useState(expense?.creditCardId ?? null);
  const [installments, setInstallments] = useState("1");

  async function save() {
    const input = {
      description: requiredText("description", description, "Digite uma descrição."),
      amount: requiredAmount("amount", amount),
      occurredOn: requiredDate("occurredOn", occurredOn),
      categoryId: requiredChoice("categoryId", categoryId),
      creditCardId,
    };
    const place = occurredOn.slice(0, 7) === month ? null : formatMonth(occurredOn.slice(0, 7));

    if (expense) {
      await api.expenses.update(expense.id, input);
      onSaved(place ? `Gasto atualizado. Agora ele aparece em ${place}.` : "Gasto atualizado.");
      return;
    }

    const count = requiredInteger("installments", installments, MAX_INSTALLMENTS, `Digite de 1 a ${MAX_INSTALLMENTS} parcelas.`);
    if (count === 1) {
      await api.expenses.create(input);
      onSaved(place ? `Gasto criado. Ele aparece em ${place}.` : "Gasto criado.");
      return;
    }
    await api.installmentPlans.create({
      creditCardId: requiredChoice("creditCardId", creditCardId, "Compra parcelada precisa de um cartão."),
      categoryId: input.categoryId,
      description: input.description,
      totalAmount: input.amount,
      installmentsCount: count,
      purchasedOn: input.occurredOn,
    });
    onSaved(place ? `Parcelamento criado. Ele começa em ${place}.` : "Parcelamento criado.");
  }

  return (
    <FormDialog
      title={expense ? "Editar gasto" : "Novo gasto"}
      confirmLabel="Salvar"
      busyLabel="Salvando…"
      creating={!expense}
      onConfirm={save}
      onClose={onClose}
    >
      {(invalid) => (
        <>
          <TextField
            label="Descrição"
            name="description"
            maxLength={200}
            value={description}
            invalid={invalid === "description"}
            onChange={setDescription}
          />
          <div className="pair">
            <TextField label="Valor" name="amount" inputMode="decimal" value={amount} invalid={invalid === "amount"} onChange={setAmount} />
            <TextField
              label="Data"
              name="occurredOn"
              type="date"
              max="9999-12-31"
              value={occurredOn}
              invalid={invalid === "occurredOn"}
              onChange={setOccurredOn}
            />
          </div>
          <SelectField
            label="Categoria"
            name="categoryId"
            invalid={invalid === "categoryId"}
            value={categoryId}
            {...(expense ? {} : { empty: "Escolha uma categoria" })}
            options={selectable(categories, expense?.categoryId ?? null, expense?.categoryName ?? null)}
            archivedLabel="removida"
            onChange={setCategoryId}
          />
          <SelectField
            label="Cartão"
            name="creditCardId"
            invalid={invalid === "creditCardId"}
            value={creditCardId}
            empty="Sem cartão"
            options={selectable(cards, expense?.creditCardId ?? null, expense?.creditCardName ?? null)}
            archivedLabel="removido"
            onChange={setCreditCardId}
          />
          {!expense && (
            <TextField
              label="Parcelas"
              name="installments"
              inputMode="numeric"
              value={installments}
              invalid={invalid === "installments"}
              hint="Em compra parcelada, o valor é o total."
              onChange={setInstallments}
            />
          )}
        </>
      )}
    </FormDialog>
  );
}
