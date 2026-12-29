import { motion, type MotionValue } from "motion/react";
import type { Mood } from "../lib/mood";

export type Expression = Mood | "wink" | "delighted";

interface Props {
  expression: Expression;
  blinking: boolean;
  gaze: { x: MotionValue<number>; y: MotionValue<number> };
  viewBox?: string;
}

export function Face({ expression, blinking, gaze, viewBox = "160 80 700 870" }: Props) {
  return (
    <svg className="penny-face" viewBox={viewBox} aria-hidden="true">
      <motion.g style={{ x: gaze.x, y: gaze.y }}>
        <Eyes expression={expression} blinking={blinking} />
        <Mouth expression={expression} />
      </motion.g>
    </svg>
  );
}

function Eyes({ expression, blinking }: Pick<Props, "expression" | "blinking">) {
  const lids = { scaleY: blinking ? 0.08 : 1 };
  const quick = { duration: 0.09 };

  switch (expression) {
    case "delighted":
      return (
        <g className="penny-line">
          <path d="M440 540 Q479 470 518 540" />
          <path d="M664 534 Q699 468 734 534" />
        </g>
      );
    case "sleepy":
      return (
        <g className="penny-line">
          <path d="M440 520 Q479 556 518 520" />
          <path d="M664 516 Q699 550 734 516" />
        </g>
      );
    case "worried":
      return (
        <>
          <motion.rect x="446" y="482" width="67" height="96" rx="33" animate={lids} transition={quick} />
          <motion.rect x="668" y="480" width="60" height="90" rx="30" animate={lids} transition={quick} />
          <g className="penny-line">
            <path d="M428 458 L506 432" />
            <path d="M664 430 L738 452" />
          </g>
        </>
      );
    default:
      return (
        <>
          <motion.rect x="444" y="459" width="71" height="125" rx="35" animate={lids} transition={quick} />
          {expression === "wink" ? (
            <g>
              <path className="penny-line" d="M657 497 L738 480" />
              <path d="M667 502 L731 489 Q731 528 726 545 Q720 557 700 557 Q682 559 676 546 Q669 530 667 502 Z" />
            </g>
          ) : (
            <motion.rect x="667" y="458" width="64" height="117" rx="32" animate={lids} transition={quick} />
          )}
        </>
      );
  }
}

function Mouth({ expression }: { expression: Expression }) {
  switch (expression) {
    case "delighted":
      return <path d="M556 618 Q608 634 662 604 Q654 672 610 674 Q566 674 556 618 Z" />;
    case "worried":
      return <path className="penny-line" d="M572 646 Q608 618 648 640" />;
    case "sleepy":
      return <path className="penny-line" d="M592 632 Q610 638 630 630" />;
    case "thinking":
      return <ellipse cx="610" cy="634" rx="15" ry="17" />;
    default:
      return <path className="penny-line" d="M557 630 Q611 652 661 609" />;
  }
}
