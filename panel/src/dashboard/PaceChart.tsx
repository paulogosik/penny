import { motion, useReducedMotion } from "motion/react";
import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { addMonths, formatMoney, formatMonth } from "../lib/format";
import { type Pace, paceSentence } from "../lib/pace";
import { type Point, smoothPath } from "../lib/smoothPath";

const WIDTH = 1000;
const HEIGHT = 300;
const TOP = 26;

interface Props {
  month: string;
  pace: Pace;
}

export function PaceChart({ month, pace }: Props) {
  const calm = useReducedMotion();
  const [inspected, setInspected] = useState<number | null>(null);
  const { current, previous, day } = pace;
  const days = current.length;
  const highest = Math.max(...current, ...previous, 1);
  const x = (index: number) => (index / (days - 1)) * WIDTH;
  const y = (value: number) => HEIGHT - (value / highest) * (HEIGHT - TOP);
  const toPoints = (values: number[], from = 0): Point[] => values.map((value, index) => [x(index + from), y(value)]);

  const spent = toPoints(current.slice(0, Math.max(day, 1)));
  const ahead = toPoints(current.slice(Math.max(day, 1) - 1), Math.max(day, 1) - 1);
  const before = toPoints(previous.slice(0, days));
  const spentPath = smoothPath(spent);
  const last = spent.at(-1)!;
  const shown = inspected ?? Math.max(day, 1);
  const previousName = formatMonth(addMonths(month, -1)).split(" ")[0];

  function inspect(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setInspected(Math.min(days, Math.max(1, Math.round(ratio * (days - 1)) + 1)));
  }

  function walk(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) {
      event.preventDefault();
      setInspected(Math.min(days, Math.max(1, shown + move)));
    }
  }

  return (
    <div
      className="pace-chart"
      role="img"
      tabIndex={0}
      aria-label={`Gasto acumulado por dia. ${paceSentence(month, pace)}.`}
      onPointerMove={inspect}
      onPointerLeave={() => setInspected(null)}
      onKeyDown={walk}
      onBlur={() => setInspected(null)}
    >
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="pace-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#6fc3ff" stopOpacity="0.42" />
            <stop offset="1" stopColor="#6fc3ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {previous.at(-1) !== 0 && <path className="pace-before" d={smoothPath(before)} />}
        <path className="pace-ahead" d={smoothPath(ahead)} />
        {day > 0 && (
          <g key={month} className="pace-drawn">
            <path className="pace-area" d={`${spentPath}L${last[0]},${HEIGHT}L0,${HEIGHT}Z`} />
            <path className="pace-now" d={spentPath} />
          </g>
        )}
      </svg>
      {day > 0 && day < days && (
        <motion.img
          key={`coin-${month}`}
          className="pace-coin"
          src="/penny-moeda.webp"
          alt=""
          draggable="false"
          style={{ left: `${(last[0] / WIDTH) * 100}%`, top: `${(last[1] / HEIGHT) * 100}%`, x: "-50%", y: "-50%" }}
          initial={calm ? false : { scale: 0, rotate: -120 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 1.05, type: "spring", stiffness: 320, damping: 15 }}
        />
      )}
      {inspected !== null && (
        <>
          <span className="pace-cursor" style={{ left: `${(x(inspected - 1) / WIDTH) * 100}%` }} />
          <div className="pace-tip" data-side={inspected > days / 2 ? "left" : "right"} style={{ left: `${(x(inspected - 1) / WIDTH) * 100}%` }}>
            <span>Até o dia {inspected}</span>
            <strong>{formatMoney(current[inspected - 1] ?? 0)}</strong>
            <span>
              {formatMoney(previous[Math.min(inspected, previous.length) - 1] ?? 0)} em {previousName}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
