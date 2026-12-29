/** The true soul of the divine pet: a tree that grows with stones, chips that wake forms, and an exchange of chips. All of it makes the pet in the fight stronger. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export type Gain = readonly [prop: number, amount: number];
export interface TreeLevel { readonly cost: number; readonly gains: readonly Gain[] }
export interface Form { readonly id: number; readonly name: string; readonly look: string; readonly isSpecial: boolean; /** A chip, or an item for the special ones. */ readonly need: number; readonly count: number; readonly gains: readonly Gain[] }
export interface Chip { readonly id: number; readonly name: string; readonly picture: string; readonly cost: number }
export interface SoulTreeData {
  /** From level 1 on, which gives nothing. A level holds the price of leaving it. */
  readonly tree: readonly TreeLevel[]; readonly forms: readonly Form[]; readonly chips: readonly Chip[]; readonly names: Readonly<Record<string, string>>;
  readonly pictures: { readonly ground: string; readonly pods: string; readonly trees: readonly string[]; readonly tops: readonly string[]; readonly dark: string; readonly light: string; readonly now: string; readonly collect: readonly string[]; readonly side: string };
  readonly rules: string; readonly formRules: string; readonly crystalHelp: string;
}
export interface Stack { readonly chip: number; readonly count: number }
export type Stacks = ReadonlyMap<number, Stack>;
export interface SoulTree { readonly level: number; readonly forms: ReadonlySet<number>; /** When a borrowed form ends. */ readonly ends: ReadonlyMap<number, number>; readonly worn: number; readonly bag: Stacks; readonly exchange: Stacks }

export const [TREE_PART, EXCHANGE_PLACES, BAG_PLACES] = [10, 3, 100] as const;
/** In the order of the original. */
export const PROPS = [1, 4, 5, 6, 7, 11, 13, 31, 14, 34, 61, 59, 60, 62, 63] as const;
const WHOLE: ReadonlySet<number> = new Set([1, 4, 5, 6, 7, 11]);
const PERCENT: ReadonlySet<number> = new Set([59, 60, 62, 63]);

export const amountWords = (prop: number, amount: number): string => (WHOLE.has(prop) ? String(amount) : `${amount / 100}${PERCENT.has(prop) ? "%" : ""}`);
export const stacksOf = (value: Value | undefined): Stacks => new Map(Object.entries(dict(value ?? null)).map(([place, one]) => { const { chipId, chipNum } = dict(one); return [Number(place), { chip: Number(chipId), count: Number(chipNum) }] as const; }).filter(([, { count }]) => count > 0));
export function soulTreeOf(answer: Value): SoulTree {
  const all = dict(answer);
  const ends = new Map(Object.entries(dict(all.actLimitObj ?? null)).map(([id, end]) => [Number(id), Number(end)] as const));
  return { level: Math.max(1, Number(all.tid) || 0), forms: new Set([...Object.values(dict(all.actArr ?? null)).map(Number), ...ends.keys()]), ends, worn: Number(all.useSid) || 0, bag: stacksOf(all.chipBag), exchange: stacksOf(all.excBag) };
}
export function sumOf(all: readonly (readonly Gain[])[]): ReadonlyMap<number, number> {
  const sum = new Map<number, number>();
  for (const [prop, amount] of all.flat()) sum.set(prop, (sum.get(prop) ?? 0) + amount);
  return sum;
}
/** Which ten levels the tree shows: the ones with the next level in them. */
export const partOf = (level: number, levels: number): number => Math.floor(Math.min(level, levels - 1) / TREE_PART);
export const freePlace = (stacks: Stacks, places: number): number | undefined => { for (let place = 1; place <= places; place++) if (!stacks.has(place)) return place; return undefined; };
export const chipsOf = (stacks: Stacks, chip: number): number => [...stacks.values()].reduce((sum, one) => (one.chip === chip ? sum + one.count : sum), 0);
/** Milliseconds as days, hours and minutes. */
export const leftWords = (left: number): string => { const minutes = Math.max(0, Math.ceil(left / 60_000)); return `Còn ${Math.floor(minutes / 1440)} ngày ${Math.floor(minutes / 60) % 24} giờ ${minutes % 60} phút`; };
