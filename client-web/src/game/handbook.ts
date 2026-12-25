/** The bosses of the handbook: which of them the automatic player may challenge now. The server counts the tries itself. */
import { dict, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";

/** The strong ones have no number of tries a day, they rest after every fight. */
export type HandbookBoss = readonly [id: number, level: number, tries: number, name: string];
export interface Handbook { readonly rest: number; readonly bosses: readonly HandbookBoss[] }
export interface Marks { readonly used: number; readonly total: number; readonly now: number; readonly each: Dict }
/** As in the original window: a boss more than this many levels below the player gives nothing. */
const WORTH = 10;

export function marksOf(answer: Value | undefined): Marks {
  const { total, t, data } = dict(answer);
  const { n, data: each } = dict(data);
  return { used: Number(n ?? 0), total: Number(total ?? 0), now: Number(t ?? 0), each: dict(each) };
}
/** The highest one the player has the level for. Bosses without a level of their own are left to the player. */
export function nextBoss({ rest, bosses }: Handbook, { used, total, now, each }: Marks, strong: boolean, level: number, skipped: ReadonlySet<number>): HandbookBoss | undefined {
  if (used >= total) return undefined;
  return bosses.filter(([id, its, tries]) => {
    if ((tries === 0) !== strong || skipped.has(id) || its <= 0 || its > level || level - its > WORTH) return false;
    const { n, t } = dict(each[id]);
    return strong ? Number(t ?? 0) === 0 || Number(t) + rest <= now : Number(n ?? 0) < tries;
  }).sort((one, two) => two[1] - one[1] || one[0] - two[0])[0];
}
