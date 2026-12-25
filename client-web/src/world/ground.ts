/** Where one can walk. The file holds one bit for each dot; routes are searched on a coarser net. */
export type Point = readonly [number, number];
/** Narrow passages slip through the coarse net, so a goal it cannot reach is searched again on the fine one. */
const [COARSE, FINE] = [10, 4];
const DIAGONAL = Math.SQRT2;
const NEAR = 24;
const MOST_STEPS = 250_000;

const CLOSE = 40;
const far = ([x0, y0]: Point, [x1, y1]: Point): number => Math.hypot(x1 - x0, y1 - y0);

/** A pile that always gives back the entry with the smallest cost. */
class Pile {
  private readonly items: [number, number][] = [];
  get size(): number { return this.items.length; }
  add(cost: number, cell: number): void {
    const { items } = this;
    let at = items.push([cost, cell]) - 1;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (items[up]![0] <= items[at]![0]) break;
      [items[up], items[at]] = [items[at]!, items[up]!];
      at = up;
    }
  }
  take(): number {
    const { items } = this;
    const [, cell] = items[0]!;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      for (let at = 0; ; ) {
        const [left, right] = [2 * at + 1, 2 * at + 2];
        let least = at;
        if (left < items.length && items[left]![0] < items[least]![0]) least = left;
        if (right < items.length && items[right]![0] < items[least]![0]) least = right;
        if (least === at) break;
        [items[least], items[at]] = [items[at]!, items[least]!];
        at = least;
      }
    }
    return cell;
  }
}

export class Ground {
  constructor(private readonly bits: Uint8Array | undefined, private readonly wide: number, readonly width: number, readonly height: number) {}

  free(x: number, y: number): boolean {
    const [px, py] = [Math.round(x), Math.round(y)];
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return false;
    if (!this.bits) return true;
    const at = py * this.wide + px;
    return ((this.bits[at >> 3] ?? 0) & (1 << (at & 7))) !== 0;
  }
  clear([x0, y0]: Point, [x1, y1]: Point): boolean {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let step = 1; step <= steps; step += 1) if (!this.free(x0 + ((x1 - x0) * step) / steps, y0 + ((y1 - y0) * step) / steps)) return false;
    return true;
  }
  /** Corner points to walk along, without the start. Empty if there is no way. A blocked goal leads as near to it as one can get. */
  route(from: Point, to: Point): readonly Point[] {
    if (this.free(...to) && this.clear(from, to)) return [to];
    let nearest: readonly Point[] = [];
    for (const size of [COARSE, FINE]) {
      const cells = this.search(from, to, size);
      const last = cells.at(-1);
      if (last && this.free(...to) && this.clear(last, to)) return this.straighten(from, [...cells, to]);
      if (last && (!nearest.length || far(last, to) < far(nearest.at(-1)!, to))) nearest = cells;
      /** Nobody can stand on the goal itself, so close to it is as good as it gets. */
      if (last && !this.free(...to) && far(last, to) < CLOSE) break;
    }
    return this.straighten(from, nearest);
  }

  private search(from: Point, to: Point, size: number): readonly Point[] {
    const [columns, rows] = [Math.ceil(this.width / size), Math.ceil(this.height / size)];
    const middleOf = (cell: number): Point => [(cell % columns) * size + size / 2, Math.floor(cell / columns) * size + size / 2];
    const cellOf = ([x, y]: Point): number =>
      Math.min(rows - 1, Math.max(0, Math.floor(y / size))) * columns + Math.min(columns - 1, Math.max(0, Math.floor(x / size)));
    const [start, goal] = [cellOf(from), cellOf(to)];
    const [goalX, goalY] = [goal % columns, Math.floor(goal / columns)];
    const left = (cell: number): number => Math.hypot((cell % columns) - goalX, Math.floor(cell / columns) - goalY);
    const cost = new Float64Array(columns * rows).fill(Infinity);
    const before = new Int32Array(columns * rows).fill(-1);
    const pile = new Pile();
    cost[start] = 0;
    pile.add(left(start), start);
    let [best, nearest] = [start, left(start)];
    for (let steps = 0; pile.size > 0 && steps < MOST_STEPS && nearest > 0; steps += 1) {
      const cell = pile.take();
      const [x, y] = [cell % columns, Math.floor(cell / columns)];
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const [nx, ny] = [x + dx, y + dy];
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
        const next = ny * columns + nx;
        const total = cost[cell]! + (dx && dy ? DIAGONAL : 1);
        if (total >= cost[next]!) continue;
        const middle = middleOf(next);
        if (!this.free(...middle) || !this.clear(cell === start ? from : middleOf(cell), middle)) continue;
        cost[next] = total;
        before[next] = cell;
        const rest = left(next);
        if (rest < nearest) [best, nearest] = [next, rest];
        pile.add(total + rest, next);
      }
    }
    const cells: Point[] = [];
    for (let cell = best; cell !== start && cell >= 0; cell = before[cell]!) cells.unshift(middleOf(cell));
    return cells;
  }
  /** Drops every point one can walk past in a straight line. */
  private straighten(from: Point, points: readonly Point[]): readonly Point[] {
    const kept: Point[] = [];
    let at = from;
    for (let index = 0; index < points.length; ) {
      let far = index;
      for (let next = Math.min(points.length - 1, index + NEAR); next > index; next -= 1) if (this.clear(at, points[next]!)) { far = next; break; }
      at = points[far]!;
      kept.push(at);
      index = far + 1;
    }
    return kept;
  }
}
/** 0 looks down, then counter-clockwise as seen on screen: 2 right, 4 up, 6 left. */
export function facing(dx: number, dy: number, before = 0): number {
  if (!dx && !dy) return before;
  return (Math.round((Math.atan2(dx, dy) * 4) / Math.PI) + 8) % 8;
}
