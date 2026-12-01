export type Point = { x: number; y: number };

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Point on a quadratic bezier. */
export function quad(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Keeps a point on screen (agents never wander off while working). */
export function inView(p: Point, pad = 10): Point {
  return { x: clamp(p.x, pad, window.innerWidth - pad), y: clamp(p.y, pad, window.innerHeight - pad) };
}

export const topLeft = (el: Element): Point => {
  const r = el.getBoundingClientRect();
  return inView({ x: r.left, y: r.top });
};
export const bottomRight = (el: Element): Point => {
  const r = el.getBoundingClientRect();
  return inView({ x: r.right, y: r.bottom });
};

/** True when at least `share` of the element (or of the viewport, for tall ones) is on screen. */
export function isOnScreen(el: Element, share = 0.35): boolean {
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
  const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
  if (!w || !h) return false;
  return (w * h) / Math.max(1, Math.min(r.width * r.height, vw * vh)) >= share;
}
