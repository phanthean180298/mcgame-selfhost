/** The settings of the screen, under the names of the original. */
import type { Dict } from "./battle.ts";

/** The server keeps some of them as numbers and some as words. */
export const isOn = (value: unknown, first = false): boolean => (value === undefined || value === null ? first : value === true || value === "true" || Number(value) === 1);
export const MOST_PEOPLE = 100;
export interface View { readonly hidesPeople: boolean; readonly hidesNames: boolean; readonly most: number }
export function viewOf({ hc, hn, maxView }: Dict): View {
  const most = Number(maxView ?? MOST_PEOPLE);
  return { hidesPeople: isOn(hc), hidesNames: isOn(hn), most: Number.isFinite(most) && most >= 0 ? most : MOST_PEOPLE };
}
/** Which of the others on the map are drawn: the nearest ones, up to the limit. */
export function shownOf(others: readonly (readonly [id: string, far: number])[], { hidesPeople, most }: View): ReadonlySet<string> {
  if (hidesPeople) return new Set();
  return new Set((others.length <= most ? others : [...others].sort(([, one], [, two]) => one - two).slice(0, most)).map(([id]) => id));
}
