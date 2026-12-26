/** Where one can walk. The file holds one bit for each dot; routes are searched on a coarser net. */
export type Point = readonly [number, number];
/** Narrow passages slip through the coarse net, so a goal it cannot reach is searched again on the fine one. */
const [COARSE, FINE] = [10, 4];
const DIAGONAL = Math.SQRT2;
const NEAR = 24;
const MOST_STEPS = 250_000;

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
  take(): readonly [cost: number, cell: number] {
    const { items } = this;
    const first = items[0]!;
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
    return first;
  }
}

export class Ground {
  /** For each net: 0 not looked at yet, 1 blocked, 2 free. */
  private readonly nets = new Map<number, Uint8Array>();
  /** Which spots of the fine net belong together. */
  private parts: Uint8Array | undefined;
  private count = 0;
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
  /** Corner points to walk along, without the start. Empty if there is no way. A blocked goal leads as near to it as one can get. Who was set down on a blocked spot steps off it first. */
  route(from: Point, to: Point): readonly Point[] {
    if (!this.free(...from)) {
      const out = this.landing(from);
      if (this.free(...out)) return [out, ...this.route(out, to)];
    }
    if (this.free(...to) && this.clear(from, to)) return [to];
    const goal = this.nearestTo(from, to);
    let nearest: readonly Point[] = [];
    for (const size of [COARSE, FINE]) {
      const cells = this.search(from, goal, size);
      const last = cells.at(-1);
      if (last && this.clear(last, goal)) return this.straighten(from, [...cells, goal]);
      if (last && (!nearest.length || far(last, goal) < far(nearest.at(-1)!, goal))) nearest = cells;
    }
    return this.straighten(from, nearest);
  }
  /** Where somebody in the air can come down: here, or on the nearest free spot. */
  landing([x, y]: Point): Point {
    if (this.free(x, y)) return [x, y];
    for (let ring = FINE; ring < Math.max(this.width, this.height); ring += FINE) {
      const count = Math.ceil((2 * Math.PI * ring) / COARSE);
      const spots = Array.from({ length: count }, (_, index): Point => { const angle = (index / count) * 2 * Math.PI; return [Math.round(x + Math.cos(angle) * ring), Math.round(y + Math.sin(angle) * ring)]; });
      const free = spots.find((spot) => this.free(...spot));
      if (free) return free;
    }
    return [x, y];
  }
  /** The goal itself, or the spot nearest to it that one can reach from here. What belongs together is looked up once for each part of a map. */
  private nearestTo(from: Point, to: Point): Point {
    const [columns, rows] = [Math.ceil(this.width / FINE), Math.ceil(this.height / FINE)];
    const at = (value: number, most: number): number => Math.min(most - 1, Math.max(0, Math.floor(value / FINE)));
    const [startX, startY, goalX, goalY] = [at(from[0], columns), at(from[1], rows), at(to[0], columns), at(to[1], rows)];
    const start = startY * columns + startX;
    const near = this.parts ??= new Uint8Array(columns * rows);
    if (near[start] === 0) this.fill(near, start, from, columns, rows);
    const part = near[start]!;
    if (near[goalY * columns + goalX] === part && this.free(...to)) return to;
    let [best, least] = [from, far(from, to)];
    /** Square rings around the goal, until no nearer spot can come. */
    for (let ring = 0; ring < Math.max(columns, rows) && (ring - 1) * FINE < least; ring += 1) {
      for (let y = Math.max(0, goalY - ring); y <= Math.min(rows - 1, goalY + ring); y += 1) {
        const step = Math.abs(y - goalY) === ring ? 1 : Math.max(1, ring * 2);
        for (let x = goalX - ring; x <= goalX + ring; x += step) {
          if (x < 0 || x >= columns || near[y * columns + x] !== part) continue;
          const spot: Point = [x * FINE + FINE / 2, y * FINE + FINE / 2];
          const away = far(spot, to);
          if (away < least) [best, least] = [spot, away];
        }
      }
    }
    return best;
  }
  /** Marks everything one can walk to from a cell with a number of its own. */
  private fill(parts: Uint8Array, start: number, from: Point, columns: number, rows: number): void {
    this.count = (this.count % 254) + 1;
    const middle = (cell: number): Point => [(cell % columns) * FINE + FINE / 2, Math.floor(cell / columns) * FINE + FINE / 2];
    parts[start] = this.count;
    const waiting = [start];
    while (waiting.length > 0) {
      const cell = waiting.pop()!;
      const [x, y] = [cell % columns, Math.floor(cell / columns)];
      const here = cell === start ? from : middle(cell);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const next = ny * columns + nx;
        if (nx < 0 || ny < 0 || nx >= columns || ny >= rows || parts[next] !== 0 || !this.clear(here, middle(next))) continue;
        parts[next] = this.count;
        waiting.push(next);
      }
    }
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
    const net = this.nets.get(size) ?? new Uint8Array(columns * rows);
    this.nets.set(size, net);
    const open = (cell: number): boolean => { if (net[cell] === 0) net[cell] = this.free(...middleOf(cell)) ? 2 : 1; return net[cell] === 2; };
    cost[start] = 0;
    pile.add(left(start), start);
    let [best, nearest] = [start, left(start)];
    for (let steps = 0; pile.size > 0 && steps < MOST_STEPS && nearest > 0; steps += 1) {
      const [paid, cell] = pile.take();
      /** A shorter way to this place was found after it was put on the pile. */
      if (paid > cost[cell]! + left(cell) + 1e-9) continue;
      const [x, y] = [cell % columns, Math.floor(cell / columns)];
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const [nx, ny] = [x + dx, y + dy];
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
        const next = ny * columns + nx;
        const total = cost[cell]! + (dx && dy ? DIAGONAL : 1);
        if (total >= cost[next]!) continue;
        if (!open(next) || !this.clear(cell === start ? from : middleOf(cell), middleOf(next))) continue;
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
