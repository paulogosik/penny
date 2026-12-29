import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { formatMoney } from "../lib/format";
import "./rolling-money.css";

export function RollingMoney({ value }: { value: number }) {
  const calm = useReducedMotion();
  const [landed, setLanded] = useState(Boolean(calm));
  const text = formatMoney(value);
  const characters = [...text];
  const comma = text.lastIndexOf(",");

  useEffect(() => {
    const frame = requestAnimationFrame(() => setLanded(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <span className="rolling" style={{ "--length": text.length }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="rolling-row">
        {characters.map((character, index) => {
          const place = characters.length - index;
          const small = index >= comma ? " small" : "";
          return /\d/.test(character) ? (
            <span key={`digit-${place}`} className={`rolling-digit${small}`} style={{ "--digit": landed ? character : 0, "--place": place }} />
          ) : (
            <span key={`sign-${place}`} className={`rolling-sign${small}`} data-sign={character === "\u00a0" ? " " : character} />
          );
        })}
      </span>
    </span>
  );
}
