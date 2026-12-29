/** The bosses of the handbook: which of them the automatic player may challenge now. The server counts the tries itself. */
import { dict, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";

export type HandbookBoss = readonly [id: number, level: number, strong: 0 | 1, name: string];
export interface Handbook { readonly bosses: readonly HandbookBoss[] }
export interface Marks { readonly used: number; readonly total: number; readonly each: number; readonly fought: Dict }
/** As in the original window: a boss more than this many levels below the player gives nothing. */
const WORTH = 10;

export function marksOf(answer: Value | undefined): Marks {
  const { total, each, data } = dict(answer);
  const { n, data: fought } = dict(data);
  return { used: Number(n ?? 0), total: Number(total ?? 0), each: Number(each ?? 0), fought: dict(fought) };
}
/** The highest one the player has the level for. Bosses without a level of their own are left to the player. */
export function nextBoss({ bosses }: Handbook, { used, total, each, fought }: Marks, strong: boolean, level: number, skipped: ReadonlySet<number>): HandbookBoss | undefined {
  if (used >= total) return undefined;
  return bosses.filter(([id, its, isStrong]) => (isStrong === 1) === strong && !skipped.has(id) && its > 0 && its <= level && level - its <= WORTH && Number(dict(fought[id]).n ?? 0) < each)
    .sort((one, two) => two[1] - one[1] || one[0] - two[0])[0];
}
