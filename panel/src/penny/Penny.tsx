import { useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Mood } from "../lib/mood";
import { onCoin } from "../lib/reactions";
import { type Expression, Face } from "./Face";
import { useBlink } from "./useBlink";
import { useGaze } from "./useGaze";
import "./penny.css";

interface Props {
  mood?: Mood;
  size: number;
  reacts?: boolean;
  entrance?: boolean;
}

export function Penny({ mood = "happy", size, reacts = false, entrance = false }: Props) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [coin, moveCoin] = useAnimate<HTMLImageElement>();
  const calm = useReducedMotion();
  const gaze = useGaze(scope);
  const [reaction, setReaction] = useState<Expression | null>(null);
  const blinking = useBlink(mood !== "sleepy");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = mood === "happy" && reaction ? reaction : mood;

  function react(expression: Expression, duration: number) {
    clearTimeout(timer.current);
    setReaction(expression);
    timer.current = setTimeout(() => setReaction(null), duration);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!entrance || calm) {
      return;
    }
    const fall = moveCoin(coin.current, { y: ["-330%", "0%"], rotate: [-70, 0] }, { delay: 0.45, duration: 0.75, ease: [0.5, 0, 0.75, 0.4] });
    const bump = animate(scope.current, { scaleY: [1, 0.955, 1.015, 1], scaleX: [1, 1.025, 0.995, 1] }, { delay: 1.18, duration: 0.5 });
    const greet = setTimeout(() => react("wink", 1100), 1500);
    return () => {
      fall.stop();
      bump.stop();
      clearTimeout(greet);
    };
  }, []);

  useEffect(() => {
    if (!reacts) {
      return;
    }
    return onCoin(() => {
      react("delighted", 1700);
      if (calm) {
        return;
      }
      void (async () => {
        await moveCoin(coin.current, { y: ["0%", "105%"] }, { duration: 0.32, ease: "easeIn" });
        void animate(scope.current, { scaleY: [1, 0.93, 1.03, 1], scaleX: [1, 1.04, 0.99, 1] }, { duration: 0.55 });
        await moveCoin(coin.current, { y: ["-330%", "0%"], rotate: [-80, 0] }, { delay: 0.35, duration: 0.6, ease: [0.5, 0, 0.75, 0.4] });
        void animate(scope.current, { scaleY: [1, 0.965, 1.01, 1] }, { duration: 0.35 });
      })();
    });
  }, [reacts, calm]);

  return (
    <div className="penny" ref={scope} style={{ width: size }} aria-hidden="true" onPointerEnter={() => mood === "happy" && react("wink", 900)}>
      <img className="penny-body" src="/penny-corpo.webp" alt="" width="700" height="870" draggable="false" />
      <div className="penny-slot">
        <img className="penny-coin" ref={coin} src="/penny-moeda.webp" alt="" width="210" height="214" draggable="false" />
      </div>
      <Face expression={shown} blinking={blinking && shown === mood} gaze={gaze} />
    </div>
  );
}
