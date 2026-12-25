/** The eight magic circles of "Ma Pháp Bí Trận": what a circle adds at its level and how far it is from the next one. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { numberOf } from "./hero.ts";

export const [CIRCLES, TOP_LEVEL, GOLD_COST, ELEMENT_COST] = [8, 30, 7, 10];
/** From the fifth circle on the better elements are used. */
export const FIRST_BETTER = 5;
export interface PrayerData {
  readonly names: readonly string[];
  readonly gives: readonly string[];
  readonly ranks: readonly string[];
  readonly rules: string;
  /** Experience of a circle at which it leaves this level, counted from the start. */
  readonly exp: readonly number[];
  readonly limits: readonly number[];
  /** Hundredths of a percent by level: circles 1 to 4, then 5 to 8. */
  readonly defence: readonly number[];
  readonly power: readonly number[];
}
export interface Circle {
  readonly kind: number;
  readonly level: number;
  readonly now: number;
  /** Nothing at the highest level. */
  readonly next: number | undefined;
  readonly rank: string | undefined;
  readonly exp: number;
  readonly need: number;
  readonly part: number;
  readonly gold: number;
  readonly elements: number;
  readonly gained: number;
  readonly isLucky: boolean;
}

export function circleOf(value: Value, data: PrayerData): Circle | undefined {
  const news = dict(value);
  const kind = numberOf(news, "praType");
  if (!(kind >= 1 && kind <= CIRCLES)) return undefined;
  const level = Math.max(0, Math.min(TOP_LEVEL, numberOf(news, "buff")));
  const table = kind >= FIRST_BETTER ? data.power : data.defence;
  const isTop = level === TOP_LEVEL;
  const start = level === 0 ? 0 : data.exp[level - 1]!;
  const exp = Math.max(0, numberOf(news, "exp") - start);
  const need = isTop ? 0 : data.exp[level]! - start;
  return {
    kind, level, exp, need, now: table[level]! / 100, next: isTop ? undefined : table[level + 1]! / 100, rank: isTop ? undefined : data.ranks[data.limits[level]!],
    part: isTop ? 1 : Math.min(1, exp / need), gold: numberOf(news, "goldNum"), elements: numberOf(news, "elementNum"), gained: numberOf(news, "addExp"), isLucky: news.critMulit === true,
  };
}
