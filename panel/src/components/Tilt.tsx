import { useReducedMotion } from "motion/react";
import type { PointerEvent, ReactNode } from "react";

const DEGREES = 13;

export function Tilt({ className, children }: { className: string; children: ReactNode }) {
  const calm = useReducedMotion();

  function lean(event: PointerEvent<HTMLDivElement>) {
    if (calm || event.pointerType !== "mouse") {
      return;
    }
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - left) / width;
    const y = (event.clientY - top) / height;
    const { style } = event.currentTarget;
    style.setProperty("--lean-y", `${(x - 0.5) * DEGREES * 2}deg`);
    style.setProperty("--lean-x", `${(0.5 - y) * DEGREES * 2}deg`);
    style.setProperty("--shine-x", `${x * 100}%`);
    style.setProperty("--shine-y", `${y * 100}%`);
  }

  function rest({ currentTarget: { style } }: PointerEvent<HTMLDivElement>) {
    for (const variable of ["--lean-x", "--lean-y", "--shine-x", "--shine-y"]) {
      style.removeProperty(variable);
    }
  }

  return (
    <div className="tilt" onPointerMove={lean} onPointerLeave={rest}>
      <div className={className}>{children}</div>
    </div>
  );
}
