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
/** How fine the picture is drawn. The original keeps it on the computer of the player, not on the server. */
export const PICTURES = ["HIGH", "MEDIUM", "LOW"] as const;
export type Picture = (typeof PICTURES)[number];
const KEPT_PICTURE = "vudl.picture";
export function pictureKept(): Picture {
  try { return PICTURES.find((kind) => kind === localStorage.getItem(KEPT_PICTURE)) ?? "HIGH"; } catch { return "HIGH"; }
}
export function keepPicture(kind: Picture): void {
  try { localStorage.setItem(KEPT_PICTURE, kind); } catch (error) { console.warn("The picture quality could not be kept.", error); }
}
/** The dots drawn for each dot of the page. */
export const dotsOf = (kind: Picture, screen: number): number => ({ HIGH: Math.min(screen, 2), MEDIUM: Math.min(screen, 1.25), LOW: 0.75 })[kind];
/** Which of the others on the map are drawn: the nearest ones, up to the limit. */
export function shownOf(others: readonly (readonly [id: string, far: number])[], { hidesPeople, most }: View): ReadonlySet<string> {
  if (hidesPeople) return new Set();
  return new Set((others.length <= most ? others : [...others].sort(([, one], [, two]) => one - two).slice(0, most)).map(([id]) => id));
}
