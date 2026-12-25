/** "Thiên Phú Pet": four pages of eleven places that make the battle pet stronger. Nine places are raised, two hold stones. Stones are fused, changed or broken up in the talent bag. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";

/** One step of a place, or one kind of stone. `next` stands under the next number of the table. */
export type TalentRow = readonly [name: string, icon: string, level: number, words: string, worth: number, energy: number, heroLevel: number, place: number, price: number, family: number, gives: string, amount: number, sign: "%" | ""];
export interface TalentData { readonly rows: Readonly<Record<string, TalentRow>>; readonly guides: readonly [talents: string, bag: string]; readonly order: readonly string[] }
export interface Stones { readonly kind: number; readonly count: number }
export interface Talents { readonly steps: ReadonlyMap<number, number>; readonly set: ReadonlyMap<number, number>; readonly bag: ReadonlyMap<number, Stones> }
/** What one call changed in the bag. No news means that the server refused and told why. */
export interface Change { readonly put: ReadonlyMap<number, Stones>; readonly left: ReadonlyMap<number, number> }

export const PAGES = 4;
export const PLACES = 11;
export const SOCKETS = [10, 11] as const;
export const MOST_LEVEL = 5;
export const BAG_PLACES = 320;
export const FUSED = 5;
export const CHANGED = 2;
export const GUIDE_STONE = 4181;
const PAGE = 10_000;
/** The server counts the same share. */
const GOLD_RATE = 0.0666666666666667;
const GUIDES_NEEDED: Readonly<Record<number, number>> = { 1: 1, 2: 3, 3: 15, 4: 50 };
const SHARES = [[850, 10], [700, 8], [400, 6], [200, 4], [100, 2]] as const;
export const FULL_ENERGY = SHARES[0][0];
const GATES: Readonly<Record<number, readonly [places: number, levels: number]>> = { 10: [4, 20], 11: [9, 35] };

export const placeOf = (page: number, index: number): number => page * PAGE + index;
export const pageOf = (place: number): number => Math.floor(place / PAGE);
export const isSocket = (place: number): boolean => place % PAGE >= SOCKETS[0];
const numbered = (all: Value | undefined): readonly (readonly [number, Value])[] => Object.entries(dict(all)).map(([key, value]) => [Number(key), value as Value]);
const stonesIn = (all: Value | undefined, kind: string, count: string): ReadonlyMap<number, Stones> =>
  new Map(numbered(all).map(([place, one]) => [place, { kind: Number(dict(one)[kind]), count: Number(dict(one)[count]) }]));
const plain = (all: Value | undefined): ReadonlyMap<number, number> => new Map(numbered(all).map(([place, value]) => [place, Number(value)] as const).filter(([, value]) => value > 0));

export const bagOf = (all: Value | undefined): ReadonlyMap<number, Stones> => stonesIn(all, "t", "n");
export const talentsOf = ({ tal, inTal, b }: Dict): Talents => ({ steps: plain(tal), set: plain(inTal), bag: bagOf(b) });
export function changeOf(answer: Value | undefined): Change | undefined {
  const { a, d } = dict(answer);
  if (a === undefined && d === undefined) return undefined;
  return { put: stonesIn(a, "tid", "ln"), left: new Map(numbered(d).map(([place, one]) => [place, Number(dict(one).ln)])) };
}
export function withChange(bag: Talents["bag"], { put, left }: Change): Talents["bag"] {
  const after = new Map([...bag].map(([place, stones]) => [place, { ...stones, count: left.get(place) ?? stones.count }] as const).filter(([, { count }]) => count > 0));
  return new Map([...after, ...put]);
}
/** A stone went into a socket or came out of it. */
export function withSet(all: Talents, news: Value | undefined): Talents {
  const { bag, pan } = dict(news);
  const { a, d } = dict(pan);
  const change = changeOf(bag);
  const gone = new Set(numbered(d).map(([place]) => place));
  return { ...all, bag: change ? withChange(all.bag, change) : all.bag, set: new Map([...[...all.set].filter(([place]) => !gone.has(place)), ...numbered(a).map(([place, one]) => [place, Number(dict(one).tid)] as const)]) };
}

/** The table holds the empty step of every place, so a place always has a row. */
export const emptySteps = ({ rows }: TalentData): ReadonlyMap<number, number> => new Map(Object.entries(rows).filter(([, row]) => row[2] === 0).map(([id, row]) => [row[7], Number(id)]));
export function nextOf({ rows }: TalentData, id: number): TalentRow | undefined {
  const [now, next] = [rows[id], rows[id + 1]];
  return now && next && next[9] === now[9] && next[2] === now[2] + 1 ? next : undefined;
}
export const goldFor = (price: number): number => Math.ceil(price * GOLD_RATE);
/** The levels that must stand on a page before one of its sockets opens. */
export function gateOf({ rows }: TalentData, { steps }: Talents, place: number): { readonly need: number; readonly has: number } | undefined {
  const gate = GATES[place % PAGE];
  if (!gate) return undefined;
  const levels = Array.from({ length: gate[0] }, (_, index) => rows[steps.get(placeOf(pageOf(place), index + 1)) ?? 0]?.[2] ?? 0);
  return { need: gate[1], has: levels.reduce((sum, level) => sum + level, 0) };
}
export const energyOf = ({ rows }: TalentData, { set }: Talents): number => [...set.values()].reduce((sum, id) => sum + (rows[id]?.[5] ?? 0), 0);
export const shareOf = (energy: number): number => SHARES.find(([from]) => energy >= from)?.[1] ?? 0;

/** A stone may be as good as its socket, not better. */
export function fits({ rows }: TalentData, { steps }: Talents, place: number, kind: number): boolean {
  const [socket, stone] = [rows[steps.get(place) ?? 0], rows[kind]];
  return !!socket && !!stone && stone[2] <= socket[2] && pageOf(stone[7]) <= pageOf(place);
}
export const areAlike = ({ rows }: TalentData, one: number, other: number): boolean => { const [a, b] = [rows[one], rows[other]]; return !!a && !!b && a[2] === b[2] && pageOf(a[7]) === pageOf(b[7]); };
export const guidesFor = (level: number): number => GUIDES_NEEDED[level] ?? 0;
/** Whether one more stone of this place of the bag is free when some of it lies in the work places. */
export const isLeft = (bag: Talents["bag"], used: readonly number[], place: number): boolean => (bag.get(place)?.count ?? 0) > used.filter((one) => one === place).length;

/** What everything set gives together, in the order of the table of properties; the share of the energy is counted in. Amounts are hundredths. */
export function sumOf(data: TalentData, all: Talents): readonly string[] {
  const share = 1 + shareOf(energyOf(data, all)) / 100;
  const sums = new Map<string, readonly [amount: number, sign: string]>();
  for (const id of [...all.steps.values(), ...all.set.values()]) {
    const row = data.rows[id];
    if (!row?.[10]) continue;
    const [before, sign] = sums.get(row[10]) ?? [0, ""];
    sums.set(row[10], [before + row[11], sign || row[12]]);
  }
  return data.order.filter((name) => (sums.get(name)?.[0] ?? 0) !== 0).map((name) => { const [amount, sign] = sums.get(name)!; return `${name}  +${Math.floor(amount * share) / 100}${sign}`; });
}
