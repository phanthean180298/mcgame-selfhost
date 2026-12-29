/** The three lists of the quest window: what was taken, what can be taken, and the rounds. */
import { type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import type { Person } from "../ui/data.ts";
import type { Progress } from "./quests.ts";
import { QuestState } from "./talk.ts";

/** Names of the kinds of quests, in the order of their numbers (GamePredef.QUEST_TYPE_NAME). */
export const KINDS: Readonly<Record<number, string>> = {
  1: "Nhiệm vụ tân thủ", 2: "Nhiệm vụ chính", 3: "Nhiệm vụ gia tộc", 4: "Nhiệm vụ phụ", 5: "Nhiệm vụ kinh doanh", 6: "Nhiệm vụ mỗi ngày", 7: "Nhiệm vụ vòng", 8: "Nhiệm vụ khiêu chiến", 9: "Nhiệm vụ treo thưởng",
  10: "Nhiệm vụ trưởng thành", 11: "Nhiệm vụ bang hội", 12: "Nhiệm vụ kỳ ngộ",
};
export const Kind = { firstSteps: 1, family: 3, loop: 7 } as const;
/** So many quests can be carried at once. */
export const MOST_QUESTS = 25;

export interface OpenQuest {
  readonly id: number; readonly type: number; readonly name: string; readonly color: number; readonly least: number; readonly most: number; readonly gender: number;
  /** The levels are those after the rebirth. */ readonly reborn?: true;
  /** Missing when every class may take it. */ readonly jobs?: readonly number[];
  /** One of the quests before it is enough. */ readonly anyBefore?: true;
  readonly before?: readonly (readonly [kind: number, id: number, count: number, table: number])[];
}
export type LoopRow = readonly [name: string, count: number, info: string, least: number, most: number, refresh: number, giver?: Person];
export interface Leaf { readonly id: number; readonly name: string; readonly color: number; readonly state: number }
export interface Group { readonly type: number; readonly name: string; readonly leaves: readonly Leaf[] }
export interface Taker { readonly self: Dict; readonly taken: ReadonlySet<number>; readonly done: ReadonlySet<number>; readonly count: (table: number, id: number) => number }

const ANY_GENDER = 2;
const [NEEDS_THING, NEEDS_QUEST] = [1, 2];
const isBetween = (value: number, least: number, most: number): boolean => value >= least && value <= most;

/** Whether somebody would give this quest now. */
export function canTake(quest: OpenQuest, { self, taken, done, count }: Taker): boolean {
  if (taken.has(quest.id) || done.has(quest.id)) return false;
  if (!isBetween(numberOf(self, quest.reborn ? "levelRe" : "level"), quest.least, quest.most)) return false;
  if (quest.gender !== ANY_GENDER && quest.gender !== numberOf(self, "gender")) return false;
  if (quest.jobs && !quest.jobs.includes(numberOf(self, "classId"))) return false;
  const before = quest.before ?? [];
  if (before.some(([kind, id, needed, table]) => kind === NEEDS_THING && count(table, id) < needed)) return false;
  const quests = before.filter(([kind]) => kind === NEEDS_QUEST);
  return quest.anyBefore ? quests.some(([, id]) => done.has(id)) : quests.every(([, id]) => done.has(id));
}
/** Puts quests under the names of their kinds, the better colours first. */
export function grouped(all: readonly (Leaf & { readonly type: number; readonly rank?: number })[]): readonly Group[] {
  const types = [...new Set(all.map(({ type }) => type))].sort((one, two) => one - two);
  return types.map((type) => ({
    type, name: KINDS[type] ?? "",
    leaves: all.filter((one) => one.type === type).sort((one, two) => two.color - one.color || (two.rank ?? two.state) - (one.rank ?? one.state)).map(({ id, name, color, state }) => ({ id, name, color, state })),
  }));
}
export const openGroups = (all: readonly OpenQuest[], taker: Taker): readonly Group[] =>
  grouped(all.filter((quest) => canTake(quest, taker)).map(({ id, type, name, color, least }) => ({ id, type, name, color, state: QuestState.open, rank: least })));

export interface Round { readonly id: number; readonly name: string; readonly isTaken: boolean }
/** The rounds one is in, then those for the own level. */
export function rounds(all: Readonly<Record<string, LoopRow>>, loops: ReadonlyMap<number, number>, level: number): readonly Round[] {
  const list = Object.entries(all).map(([id, row]) => ({ id: Number(id), row }));
  const isIn = ({ id, row }: (typeof list)[number]): boolean => loops.has(id) && loops.get(id)! < row[1];
  return [...list.filter(isIn).map(({ id, row }) => ({ id, name: row[0], isTaken: true })), ...list.filter((one) => !isIn(one) && isBetween(level, one.row[3], one.row[4])).map(({ id, row }) => ({ id, name: row[0], isTaken: false }))]
    .sort((one, two) => Number(two.isTaken) - Number(one.isTaken) || one.id - two.id);
}
/** Minutes until a round can be taken again. */
export const waits = (taken: number | undefined, refresh: number, now: number): number => (taken === undefined ? 0 : Math.max(0, Math.ceil((refresh - (now - taken) / 1000) / 60)));
/** The quest of a round that is in progress. */
export const questOf = (loop: number, quests: Iterable<Progress>, loopOf: (quest: number) => number | undefined): Progress | undefined => [...quests].find(({ id }) => loopOf(id) === loop);
