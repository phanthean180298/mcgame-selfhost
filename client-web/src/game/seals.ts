/** "Ấn Thạch DURRAS": below each gem of a worn piece lies a second one, and both together add something more. */
import { dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";

export const [HOLES, TOP_LEVEL, PIECES] = [10, 5, 12];
/** What opening a hole costs in dust, by the number of open holes, and what the next level costs, by the level. */
const [OPEN_DUST, RAISE_DUST] = [[50, 60, 77, 102, 136, 180, 234, 299, 375, 463], [110, 110, 275, 529, 582]] as const;
const BY_LEVEL = [1, 1, 3.332, 6.0148, 15.81847, 23.26693] as const;
const [SHARE, CENT] = [10_000, 100];
export type Pair = readonly [prop: number, amount: number];
export interface SealData { readonly pairs: Readonly<Record<string, Pair>>; readonly props: readonly string[]; readonly words: readonly string[]; readonly arrows: readonly string[] }
/** Holes: nothing when closed, 0 when open and empty, else the stone. */
export interface Seal { readonly level: number; readonly holes: readonly (number | undefined)[] }
export interface Gem { readonly prop: number; readonly amount: number; readonly color: number }

export function sealsOf(value: Value | undefined): ReadonlyMap<number, Seal> {
  return new Map(Object.entries(dict(value)).map(([place, raw]) => {
    const data = dict(dict(raw).data);
    const holes = Array.from({ length: HOLES }, (_, index) => { const stone = Number(data[`s${index + 1}`] ?? -1); return stone > -1 ? stone : undefined; });
    return [Number(place), { level: Math.max(1, Number(dict(raw).lvl) || 1), holes }] as const;
  }));
}
export const NO_SEAL: Seal = { level: 1, holes: Array.from({ length: HOLES }, () => undefined) };
export const openIn = ({ holes }: Seal): number => holes.filter((hole) => hole !== undefined).length;
/** Which hole takes the next stone: the chosen one when it is free, else the first free one. */
export const freeIn = ({ holes }: Seal, chosen: number): number => (holes[chosen] === 0 ? chosen : holes.indexOf(0));
export const openCost = (seal: Seal): { readonly dust: number; readonly color: number } => { const open = openIn(seal); return { dust: OPEN_DUST[open] ?? 0, color: Math.floor(open / 2) }; };
export const raiseCost = ({ level }: Seal): number => RAISE_DUST[level] ?? 0;
const cents = (amount: number): number => Math.floor(amount * CENT) / CENT;
/** What a gem and its stone add together. Two of a kind add nothing. */
export function togetherOf({ pairs }: SealData, gem: Gem | undefined, stone: Gem | undefined, level: number): Pair | undefined {
  if (!gem || !stone) return undefined;
  const pair = pairs[`${Math.min(gem.prop, stone.prop)}-${Math.max(gem.prop, stone.prop)}`];
  return pair && [pair[0], cents((pair[1] / SHARE) * (gem.color + stone.color + 2) * (BY_LEVEL[level] ?? 1))];
}
/** A stone of the same kind as its gem gives nothing of its own. */
export const isWeak = (gem: Gem | undefined, stone: Gem | undefined): boolean => gem !== undefined && stone !== undefined && gem.prop === stone.prop;
