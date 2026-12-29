import { useReducedMotion } from "motion/react";
import { type PointerEvent, useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router";
import type { CategorySpending } from "../api/types";
import { categoryIcon, toneOf } from "../lib/categoryIcon";
import { type Coin, coinRadii, dropCoins, settle, step } from "../lib/coins";

const WIDTH = 520;
const HEIGHT = 430;
const REST = 0.35;
const CALM_FRAMES = 25;
const CLICK_DISTANCE = 6;

interface Props {
  categories: CategorySpending[];
  linkTo: (categoryId: string) => string;
}

interface Grab {
  id: string;
  startX: number;
  startY: number;
  moved: boolean;
  trail: { x: number; y: number; time: number }[];
}

export function CoinJar({ categories, linkTo }: Props) {
  const calm = useReducedMotion();
  const navigate = useNavigate();
  const jar = useRef<HTMLDivElement>(null);
  const coins = useRef<Coin[]>([]);
  const elements = useRef(new Map<string, HTMLElement>());
  const grab = useRef<Grab | null>(null);
  const wake = useRef(() => {});
  const radii = coinRadii(
    categories.map(({ total }) => total),
    WIDTH,
    HEIGHT,
  );
  const signature = categories.map(({ categoryId, total }) => `${categoryId}:${total}`).join();

  useLayoutEffect(() => {
    grab.current = null;
    coins.current = dropCoins(
      categories.map(({ categoryId }) => categoryId),
      radii,
      WIDTH,
    );
    let frame = 0;
    let quiet = 0;

    function paint() {
      for (const coin of coins.current) {
        const element = elements.current.get(coin.id);
        if (element) {
          element.style.transform = `translate(${coin.x - coin.r}px, ${coin.y - coin.r}px)`;
        }
      }
    }

    function tick() {
      quiet = step(coins.current, WIDTH, HEIGHT, grab.current?.id ?? null) < REST && !grab.current ? quiet + 1 : 0;
      paint();
      frame = quiet < CALM_FRAMES ? requestAnimationFrame(tick) : 0;
    }

    if (calm) {
      settle(coins.current, WIDTH, HEIGHT);
      paint();
      return;
    }
    wake.current = () => {
      quiet = 0;
      frame ||= requestAnimationFrame(tick);
    };
    paint();
    wake.current();
    return () => cancelAnimationFrame(frame);
  }, [signature, calm]);

  function place(event: PointerEvent) {
    const box = jar.current!.getBoundingClientRect();
    const scale = WIDTH / box.width;
    return { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale };
  }

  function take(event: PointerEvent<HTMLElement>, id: string) {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { id, startX: event.clientX, startY: event.clientY, moved: false, trail: [] };
  }

  function drag(event: PointerEvent) {
    const held = grab.current;
    if (!held) {
      return;
    }
    held.moved ||= Math.hypot(event.clientX - held.startX, event.clientY - held.startY) > CLICK_DISTANCE;
    const coin = coins.current.find(({ id }) => id === held.id);
    if (!held.moved || calm || !coin) {
      return;
    }
    const { x, y } = place(event);
    coin.x = Math.min(WIDTH - coin.r, Math.max(coin.r, x));
    coin.y = Math.min(HEIGHT - coin.r, y);
    held.trail = [...held.trail.slice(-4), { x: coin.x, y: coin.y, time: event.timeStamp }];
    wake.current();
  }

  function release() {
    const held = grab.current;
    grab.current = null;
    if (!held) {
      return;
    }
    if (!held.moved) {
      navigate(linkTo(held.id));
      return;
    }
    const coin = coins.current.find(({ id }) => id === held.id);
    const first = held.trail[0];
    const last = held.trail.at(-1);
    if (coin && first && last && last.time > first.time) {
      const frames = (last.time - first.time) / 16;
      coin.vx = Math.max(-26, Math.min(26, (last.x - first.x) / frames));
      coin.vy = Math.max(-26, Math.min(26, (last.y - first.y) / frames));
    }
    wake.current();
  }

  return (
    <div className="jar-frame" aria-hidden="true">
      <div className="jar" ref={jar} style={{ "--jar-width": WIDTH, "--jar-height": HEIGHT }}>
        <div className="jar-stage">
          {categories.map(({ categoryId, name, total }, index) => {
            const radius = radii[index]!;
            const Icon = categoryIcon(name);
            return (
              <div
                key={categoryId}
                className="coin"
                data-tone={index === 0 ? "top" : toneOf(name)}
                data-size={radius > 72 ? "large" : "small"}
                ref={(element) => {
                  if (element) {
                    elements.current.set(categoryId, element);
                  }
                  return () => {
                    elements.current.delete(categoryId);
                  };
                }}
                style={{ width: radius * 2, height: radius * 2, "--radius": `${radius}px` }}
                onPointerDown={(event) => take(event, categoryId)}
                onPointerMove={drag}
                onPointerUp={release}
                onPointerCancel={() => {
                  grab.current = null;
                }}
              >
                <Icon size={Math.max(18, Math.min(38, radius * 0.5))} strokeWidth={2.2} />
                {radius > 46 && <span className="coin-name">{name}</span>}
                {radius > 46 && <span className="coin-value">{compact(total)}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const wholeMoney = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const shortMoney = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function compact(value: number): string {
  return `R$ ${(value < 100_000 ? wholeMoney : shortMoney).format(value)}`;
}
