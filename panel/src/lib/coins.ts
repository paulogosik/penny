export interface Coin {
  id: string;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const FILL = 0.5;
const MIN_RADIUS = 22;
const GRAVITY = 0.55;
const FRICTION = 0.985;
const BOUNCE = 0.28;
const PASSES = 8;
const MAX_RISE = 14;
const MAX_SLIDE = 18;
const REST = 0.35;
const MAX_STEPS = 1500;

export function coinRadii(values: number[], width: number, height: number): number[] {
  const sum = values.reduce((total, value) => total + value, 0);
  if (sum === 0) {
    return values.map(() => MIN_RADIUS);
  }
  const scale = Math.sqrt((width * height * FILL) / (Math.PI * sum));
  const largest = Math.max(...values.map((value) => scale * Math.sqrt(value)));
  const limit = Math.min(width, height) * 0.34;
  const fit = largest > limit ? limit / largest : 1;
  return values.map((value) => Math.max(MIN_RADIUS, scale * fit * Math.sqrt(value)));
}

export function dropCoins(ids: string[], radii: number[], width: number): Coin[] {
  let top = 0;
  return ids.map((id, index) => {
    const r = radii[index] ?? MIN_RADIUS;
    const lane = 0.5 + 0.34 * Math.sin(index * 2.4);
    top -= r * 1.3;
    const coin = { id, r, x: r + (width - 2 * r) * lane, y: top - r, vx: Math.sin(index * 5) * 1.5, vy: 0 };
    top -= r * 0.4;
    return coin;
  });
}

export function step(coins: Coin[], width: number, height: number, heldId: string | null = null): number {
  const before = coins.map(({ x, y }) => ({ x, y }));
  for (const coin of coins) {
    if (coin.id !== heldId) {
      coin.vy += GRAVITY;
      coin.vx *= FRICTION;
      coin.vy *= FRICTION;
      coin.x += coin.vx;
      coin.y += coin.vy;
    }
  }
  for (let pass = 0; pass < PASSES; pass++) {
    separate(coins, heldId);
    for (const coin of coins) {
      if (coin.id !== heldId) {
        keepInside(coin, width, height);
      }
    }
  }
  let fastest = 0;
  coins.forEach((coin, index) => {
    const { x, y } = before[index]!;
    if (coin.id === heldId) {
      coin.vx = 0;
      coin.vy = 0;
      return;
    }
    const movedX = coin.x - x;
    const movedY = coin.y - y;
    coin.vx = Math.max(-MAX_SLIDE, Math.min(MAX_SLIDE, bounced(coin.vx, movedX)));
    coin.vy = Math.max(-MAX_RISE, bounced(coin.vy, movedY));
    fastest = Math.max(fastest, Math.hypot(movedX, movedY));
  });
  return fastest;
}

export function settle(coins: Coin[], width: number, height: number): Coin[] {
  for (let count = 0, calm = 0; count < MAX_STEPS && calm < 12; count++) {
    calm = step(coins, width, height) < REST ? calm + 1 : 0;
  }
  return coins;
}

function bounced(velocity: number, moved: number): number {
  const stopped = velocity - moved;
  if (Math.abs(stopped) < 0.01) {
    return velocity;
  }
  const rebound = moved - stopped * BOUNCE;
  return Math.abs(rebound) < 0.9 ? moved * 0.6 : rebound;
}

function separate(coins: Coin[], heldId: string | null) {
  for (let i = 0; i < coins.length; i++) {
    for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i]!;
      const b = coins[j]!;
      const dx = b.x - a.x || (i - j) * 0.01;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 0.01;
      const overlap = a.r + b.r - distance;
      if (overlap <= 0) {
        continue;
      }
      const massA = a.id === heldId ? Number.POSITIVE_INFINITY : a.r * a.r;
      const massB = b.id === heldId ? Number.POSITIVE_INFINITY : b.r * b.r;
      const shareA = massB === Number.POSITIVE_INFINITY ? 1 : massA === Number.POSITIVE_INFINITY ? 0 : massB / (massA + massB);
      const nx = dx / distance;
      const ny = dy / distance;
      a.x -= nx * overlap * shareA;
      a.y -= ny * overlap * shareA;
      b.x += nx * overlap * (1 - shareA);
      b.y += ny * overlap * (1 - shareA);
    }
  }
}

function keepInside(coin: Coin, width: number, height: number) {
  coin.x = Math.min(width - coin.r, Math.max(coin.r, coin.x));
  coin.y = Math.min(height - coin.r, coin.y);
}
