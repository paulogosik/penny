import { api } from "../api/client";
import { Loaded } from "../components/Loaded";
import { useLoad } from "../lib/useLoad";
import { useTitle } from "../lib/useTitle";
import { ExpenseBrowser } from "./ExpenseBrowser";

export function ExpensesPage() {
  useTitle("Gastos");
  const options = useLoad("opções", async (signal) => {
    const [categories, cards] = await Promise.all([api.expenseCategories.list(true, signal), api.creditCards.list(true, signal)]);
    return { categories, cards };
  });

  return <Loaded load={options}>{({ categories, cards }) => <ExpenseBrowser categories={categories} cards={cards} />}</Loaded>;
}
