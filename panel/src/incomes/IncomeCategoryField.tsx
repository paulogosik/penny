import type { IncomeCategory } from "../api/types";
import { SelectField } from "../components/SelectField";
import { selectable } from "../lib/options";
import { requiredChoice } from "../lib/validate";

const FIELD = "categoryId";

interface Props {
  item: { categoryId: string; categoryName: string } | null;
  categories: IncomeCategory[];
  value: string | null;
  invalid: string | null;
  onChange: (id: string | null) => void;
}

export function IncomeCategoryField({ item, categories, value, invalid, onChange }: Props) {
  return (
    <SelectField
      label="Categoria"
      name={FIELD}
      invalid={invalid === FIELD}
      value={value}
      {...(item ? {} : { empty: "Escolha uma categoria" })}
      options={selectable(categories, item?.categoryId ?? null, item?.categoryName ?? null)}
      archivedLabel="removida"
      onChange={onChange}
    />
  );
}

export function requiredIncomeCategory(id: string | null, categories: IncomeCategory[]): string {
  const hasActive = categories.some((category) => !category.archived);
  return requiredChoice(FIELD, id, hasActive ? undefined : "Crie uma categoria de renda em Categorias primeiro.");
}
