import type { ReactNode } from "react";
import "./tank.css";

interface Props {
  label: string;
  description: string;
  percent: number;
  level: "ok" | "near" | "over" | "done";
  children: ReactNode;
}

export function Tank({ label, description, percent, level, children }: Props) {
  return (
    <div
      className="tank"
      data-level={level}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(100, percent)}
      aria-valuenow={percent}
      aria-valuetext={description}
    >
      <span className="tank-fill" data-testid="medida" style={{ height: `${Math.min(100, percent)}%` }}>
        <svg className="tank-wave" viewBox="0 0 240 14" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 7 Q15 0 30 7 T60 7 T90 7 T120 7 T150 7 T180 7 T210 7 T240 7 V14 H0 Z" />
        </svg>
      </span>
      <span className="tank-icon">{children}</span>
    </div>
  );
}
