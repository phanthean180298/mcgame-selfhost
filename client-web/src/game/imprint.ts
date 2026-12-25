/** The imprint book: eight pages, each opened with a set of three pieces of fashion and then raised to level 10 with powder. Prices and limits are those of the server (internal/application/imprint/service.go), which takes gold where the original took its shop money. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { lying, Places, type Things } from "./items.ts";

export const MOST_LEVEL = 10;
export const POWDER = 6874;
export const OPEN_PRICE = 5990;
export interface Pack { readonly tab: string; readonly count: number; readonly price: number; readonly money: string; readonly daily: number }
export const PACKS: readonly Pack[] = [
  { tab: "Điểm", count: 255, price: 12990, money: "Vàng", daily: 3 },
  { tab: "Vàng", count: 10, price: 888, money: "Vàng", daily: 3 },
  { tab: "Kim phiếu", count: 10, price: 1688, money: "Kim phiếu", daily: 1 },
  { tab: "Kim cương", count: 10, price: 888, money: "Vàng", daily: 3 },
];
/** The order of the original, with the names it writes. */
export const PROPS: readonly (readonly [prop: number, name: string])[] = [
  [1, "HP"], [4, "Công VL"], [5, "Công MP"], [6, "Phòng VL"], [7, "Phòng MP"], [11, "Tốc"], [13, "Bạo"], [31, "Kháng Bạo"],
  [8, "Chính xác"], [9, "Né"], [14, "XPN"], [61, "Kháng XPN"], [32, "debuff chính xác"], [58, "Kháng debuff"], [34, "Miễn tử"], [72, "Phá kích"],
];

/** What one level costs and what it gives to each of the six classes, as "prop:value|...". */
export type Step = readonly [cost: number, byClass: readonly string[]];
export interface Page { readonly id: number; readonly name: string; readonly set: readonly number[]; readonly steps: readonly Step[] }
export interface Book { readonly levels: ReadonlyMap<number, number>; readonly left: readonly number[] }
export type Totals = ReadonlyMap<number, number>;

export function bookOf(news: Value | undefined): Book {
  const { tc, lt, lt2, lt3, lt4 } = dict(news);
  const levels = new Map(Object.entries(dict(tc)).map(([page, level]) => [Number(page), Number(level)] as const).filter(([, level]) => level > 0));
  return { levels, left: [lt, lt2, lt3, lt4].map((left) => Math.max(0, Number(left) || 0)) };
}
const pairsIn = (words: string): readonly (readonly [number, number])[] =>
  words.split("|").map((one) => one.split(":").map(Number)).filter((pair): pair is [number, number] => pair.length === 2 && pair[0]! > 0 && pair[1]! > 0) as readonly (readonly [number, number])[];
const sum = (pairs: readonly (readonly [number, number])[]): Totals => pairs.reduce((all, [prop, value]) => new Map([...all, [prop, (all.get(prop) ?? 0) + value]]), new Map<number, number>());

export const givenBy = (page: Page, level: number, job: number): Totals => sum(pairsIn(page.steps[level - 1]?.[1][job - 1] ?? ""));
/** What all open pages give together. */
export const totalOf = (pages: readonly Page[], { levels }: Book, job: number): Totals =>
  sum(pages.flatMap((page) => [...givenBy(page, levels.get(page.id) ?? 0, job)]));
/** The powder the next level takes, or nothing at the highest one. */
export const nextCost = (page: Page, level: number): number | undefined => (level < MOST_LEVEL ? page.steps[level]?.[0] : undefined);
/** Which pieces of the set lie in the bag. Worn ones do not count, as in the original. */
export function setInBag({ set }: Page, things: Things): readonly boolean[] {
  const inBag = new Set([...lying(things, Places.bag).values()].filter(({ equipment }) => equipment).map(({ template }) => template));
  return set.map((template) => inBag.has(template));
}
