/** "Sao Lấp Lánh": bundles of things that are cheaper together, each bought a few times at most. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import type { Owned } from "./items.ts";
import type { Session } from "./session.ts";

const EQUIPMENT = 19;
const COINS: Readonly<Record<string, string>> = { gold: "Vàng", point: "Vcoin", integral: "Điểm thưởng" };
export interface Part { readonly thing: Owned; readonly before: number; readonly now: number; /** May be left out of the bundle. */ readonly isFree: boolean }
export interface Bundle { readonly id: Value; readonly name: string; readonly coin: string; readonly parts: readonly Part[]; readonly bought: number; readonly most: number; readonly ends: number }

const inTurn = (all: Value | undefined): readonly Dict[] => Object.entries(dict(all)).sort(([one], [two]) => Number(one) - Number(two)).map(([, value]) => dict(value));
function partOf(award: Dict, place: number): Part {
  const thing: Owned = { id: 0, equipment: Number(award.itemType) === EQUIPMENT, template: Number(award.itemId), place: 0, count: Number(award.stackNum) || 1, color: Number(award.quality) || 0, stars: 0, prefix: 0, bound: Number(award.binded) > 0, bonuses: [] };
  return { thing, before: Number(award.original) || 0, now: Number(award.discount) || 0, isFree: place > 0 && String(award.checkable) === "false" };
}
export const bundlesOf = (answer: Value): readonly Bundle[] => inTurn(answer).map((one, place) => ({
  id: one.id ?? String(place), name: String((Number(one.index ?? place) || 0) + 1), coin: COINS[String(one.currency)] ?? "", parts: inTurn(one.award).map(partOf),
  bought: Number(one.buyNum) || 0, most: Number(one.limit) || 0, ends: Number(one.end) || 0,
}));
/** What the chosen parts cost: before, now, and the difference. */
export function totalOf({ parts }: Bundle, left: ReadonlySet<number>): { readonly before: number; readonly now: number; readonly less: number } {
  const taken = parts.filter((_, place) => !left.has(place));
  const [before, now] = [taken.reduce((sum, part) => sum + part.before, 0), taken.reduce((sum, part) => sum + part.now, 0)];
  return { before, now, less: before - now };
}
export const readBundles = async (session: Session): Promise<readonly Bundle[]> => bundlesOf(await session.ask("getSendCombineAct"));
/** Answers how many times the bundle was bought by now. */
export const buyBundle = (session: Session, { id, parts }: Bundle, left: ReadonlySet<number>): Promise<number> =>
  session.askNumber("buySendCombine", id, ...[1, 2, 3].map((place) => parts[place]?.isFree === true && !left.has(place)));
