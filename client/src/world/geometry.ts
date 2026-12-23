export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

export const samePoint = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;

export const roundPoint = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });

export const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

export const clampToMap = (p: Point, map: Size): Point => ({
  x: clamp(p.x, 0, map.width - 1),
  y: clamp(p.y, 0, map.height - 1),
});

/** The point `step` units from `from` towards `to`, never past it. */
export function towards(from: Point, to: Point, step: number): Point {
  const total = distance(from, to);
  if (total <= step) return { x: to.x, y: to.y };
  const part = step / total;
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
}
