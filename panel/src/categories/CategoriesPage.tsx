import { useTitle } from "../lib/useTitle";
import { ExpenseCategories } from "./ExpenseCategories";
import { IncomeCategories } from "./IncomeCategories";

export function CategoriesPage() {
  useTitle("Categorias");
  return (
    <>
      <ExpenseCategories />
      <IncomeCategories />
    </>
  );
}
