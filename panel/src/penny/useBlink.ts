import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export function useBlink(awake: boolean): boolean {
  const calm = useReducedMotion();
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!awake || calm) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    function open() {
      setBlinking(false);
      timer = setTimeout(close, 2400 + Math.random() * 3600);
    }
    function close() {
      setBlinking(true);
      timer = setTimeout(open, 120);
    }
    timer = setTimeout(close, 1800 + Math.random() * 2000);
    return () => clearTimeout(timer);
  }, [awake, calm]);

  return blinking;
}
