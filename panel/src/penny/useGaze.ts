import { type MotionValue, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { type RefObject, useEffect } from "react";

const REACH_X = 26;
const REACH_Y = 16;
const FALLOFF = 420;

export function useGaze(element: RefObject<HTMLElement | null>): { x: MotionValue<number>; y: MotionValue<number> } {
  const calm = useReducedMotion();
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const spring = { stiffness: 170, damping: 20, mass: 0.6 };
  const x = useSpring(targetX, spring);
  const y = useSpring(targetY, spring);

  useEffect(() => {
    if (calm) {
      return;
    }
    function look(event: PointerEvent) {
      const box = element.current?.getBoundingClientRect();
      if (!box) {
        return;
      }
      const dx = event.clientX - (box.left + box.width * 0.62);
      const dy = event.clientY - (box.top + box.height * 0.52);
      const distance = Math.hypot(dx, dy);
      const strength = Math.min(1, distance / FALLOFF);
      targetX.set((dx / (distance || 1)) * strength * REACH_X);
      targetY.set((dy / (distance || 1)) * strength * REACH_Y);
    }
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, [calm, element, targetX, targetY]);

  return { x, y };
}
