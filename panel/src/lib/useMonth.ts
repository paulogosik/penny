import { useSearchParams } from "react-router";
import { useSession } from "../session";
import { currentMonth, isMonth } from "./month";

export function useMonth() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const current = currentMonth(user.timezone);
  const requested = params.get("mes") ?? "";
  const month = isMonth(requested) ? requested : current;

  return {
    month,
    isCurrent: month === current,
    setMonth: (next: string | null) => setParams(next === null ? {} : { mes: next }),
  };
}
