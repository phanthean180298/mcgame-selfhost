/** Shops where goods are taken for points, some of them only so often. */
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface PointGood { readonly id: number; readonly equipment: boolean; readonly template: number; readonly bound: boolean; readonly cost: number; readonly tab: number; readonly limit: number; readonly most: number }
export interface PointShop { readonly name: string; readonly hint: string; readonly tabs: readonly string[]; readonly score: string; readonly key: string; readonly points: string; readonly goods: readonly PointGood[] }
/** How many were taken, by kind of limit and by good. */
export type Taken = Readonly<Record<number, Readonly<Record<string, number>>>>;

const LIMITS = ["", "dayDict", "weekDict", "monthDict", "totalDict"] as const;
const LIMIT_WORDS = ["Không giới hạn lượng đổi", "Lượng đổi trong ngày", "Lượng đổi trong tuần", "Lượng đổi trong tháng", "Giới hạn đổi mỗi người"] as const;
/** The server takes no more at once. */
export const MOST_AT_ONCE = 999;

const countsOf = (value: Parameters<typeof dict>[0]): Readonly<Record<string, number>> => Object.fromEntries(Object.entries(dict(value)).map(([id, count]) => [id, Number(count) || 0]));
export const leftOf = ({ id, limit, most }: PointGood, taken: Taken): number => (limit <= 0 ? MOST_AT_ONCE : Math.max(0, most - (taken[limit]?.[id] ?? 0)));
export const limitWords = (good: PointGood, taken: Taken): string => (good.limit <= 0 ? LIMIT_WORDS[0] : `${LIMIT_WORDS[good.limit] ?? LIMIT_WORDS[4]}：${leftOf(good, taken)}`);

export async function takenBy(session: Pick<Session, "ask">): Promise<Taken> {
  const answer = await session.ask("updateLimit");
  return Object.fromEntries(LIMITS.map((name, limit) => [limit, countsOf(name ? answer[name] ?? null : null)]));
}
/** Gives back the counts after it. A refusal is a red note of the server. */
export async function exchange(session: Pick<Session, "askUnless">, good: PointGood, count: number, taken: Taken): Promise<Taken> {
  const counts = countsOf(await session.askUnless("onRedMsg", "exchangeItem", String(good.id), count));
  return good.limit > 0 ? { ...taken, [good.limit]: counts } : taken;
}
