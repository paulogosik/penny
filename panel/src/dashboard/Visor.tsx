import { TrendingDown, TrendingUp } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import type { Dashboard } from "../api/types";
import { RollingMoney } from "../components/RollingMoney";
import { addMonths, formatMoney, formatMonth } from "../lib/format";
import { currentDay } from "../lib/month";
import { isOverspent, type Mood, moodOf, remarkOf } from "../lib/mood";
import { describePace, paceOf } from "../lib/pace";
import { Face } from "../penny/Face";
import { useGaze } from "../penny/useGaze";
import { useBlink } from "../penny/useBlink";
import { useSession } from "../session";
import { PaceChart } from "./PaceChart";

export function Visor({ data }: { data: Dashboard }) {
  const { user } = useSession();
  const pace = paceOf(data.month, currentDay(user.timezone), data.daily, data.previousDaily);
  const comparison = describePace(data.month, pace);

  return (
    <div className="visor">
      <div className="visor-top">
        <Total label="Gastos" className="lead-total" value={data.totalExpenses}>
          <p className="pace" data-direction={pace.difference === null || pace.difference === 0 ? "flat" : pace.difference < 0 ? "less" : "more"}>
            {pace.difference !== null && pace.difference < 0 && <TrendingDown size={18} strokeWidth={2.6} aria-hidden="true" />}
            {pace.difference !== null && pace.difference > 0 && <TrendingUp size={18} strokeWidth={2.6} aria-hidden="true" />}
            <span>
              {comparison.amount !== null && <strong>{formatMoney(comparison.amount)} </strong>}
              {comparison.text}
            </span>
          </p>
        </Total>
        <VisorFace mood={moodOf(data)} remark={remarkOf(data)} />
      </div>
      <PaceChart month={data.month} pace={pace} />
      <div className="visor-bottom">
        <Total label="Renda" value={data.totalIncome} />
        <Total label="Saldo" value={data.balance}>
          {data.balance < 0 && <p className="total-note">{isOverspent(data) ? "Você gastou mais do que recebeu" : "Nenhuma renda registrada"}</p>}
        </Total>
        <p className="pace-legend" aria-hidden="true">
          <span className="now" data-line={pace.day === 0 ? "dotted" : "solid"}>
            {formatMonth(data.month).split(" ")[0]}
          </span>
          {pace.previous.at(-1) !== 0 && (
            <span className="before" data-line="solid">
              {formatMonth(addMonths(data.month, -1)).split(" ")[0]}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

function VisorFace({ mood, remark }: { mood: Mood; remark: string }) {
  const element = useRef<HTMLDivElement>(null);
  const gaze = useGaze(element);
  const blinking = useBlink(mood !== "sleepy");

  return (
    <div className="visor-face" ref={element}>
      <Face expression={mood} blinking={blinking} gaze={gaze} viewBox="396 400 384 296" />
      <p>{remark}</p>
    </div>
  );
}

interface TotalProps {
  label: string;
  value: number;
  className?: string;
  children?: ReactNode;
}

function Total({ label, value, className = "", children }: TotalProps) {
  const id = useId();
  return (
    <div className={`total ${className}`} role="group" aria-labelledby={id}>
      <p className="total-label" id={id}>
        {label}
      </p>
      <p className="total-value">
        <RollingMoney value={value} />
      </p>
      {children}
    </div>
  );
}
