/** What the quest window of the original tells beside the story: the kind of a quest, who gives it, who takes it, and what it costs. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { QuestFacts } from "../../src/ui/data.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";

const [ACTIVITY, LOOP] = ["6", "7"];
const [ONE_OF, BY_CLASS] = ["2", "3"];
/** An activity quest with a limit for the day, except this one. */
const DAILY_EXCEPT = "2766";
/** Words of "Language.QUESTGUIDE_S" by quest type and by the number of a round. */
const KINDS: Readonly<Record<string, number>> = { 1: 2, 2: 3, 3: 4, 4: 5, 6: 6, 9: 7, 10: 8, 11: 9, 12: 10 };
const ROUNDS: Readonly<Record<string, number>> = { 2: 11, 3: 12, 4: 13, 5: 14, 6: 15, 7: 16, 8: 17, 9: 18, 16: 21 };
/** The table of the original misses a letter. */
const MISSPELT = ["Thàh", "Thành"] as const;
const [DAILY, DUNGEON] = [19, 20];
const PRICES: Readonly<Record<string, string>> = { 1: "Ngân phiếu", 2: "Bạc", 3: "Kim phiếu", 4: "Vàng", 10: "Chiến tích", 11: "Điểm Năng Lượng" };

export function questFacts(): (row: Row) => QuestFacts {
  const read = (path: string): string => readFileSync(join(ROOT, "docs/client", path), "utf8");
  const words = new Map([...read("config/Language.as").matchAll(/QUESTGUIDE_S\[(\d+)\] = "([^"]*)"/g)].map(([, at, word]) => [Number(at), word!.replace(...MISSPELT)]));
  const dungeons = new Set([.../DUPLICATE_TASK_IDS:Object = \{([^}]*)\}/.exec(read("predef/GamePredef.as"))![1]!.matchAll(/"(\d+)"/g)].map(([, id]) => id!));
  const maps = new Map(rowsOf("TBL_MAP").map(({ id, name }) => [id!, (name ?? "").trim()]));
  const people = new Map(rowsOf("TBL_NPC").map(({ id, name, posMapId }) => [id!, [name!.trim(), maps.get(posMapId!) ?? ""] as const]));
  const kindOf = ({ id, type, subType, lm }: Row): string => {
    const round = subType?.split("-")[1] ?? "";
    if (type === ACTIVITY && dungeons.has(id!)) return words.get(DUNGEON)!;
    if (type === ACTIVITY && Number(lm) > 0 && id !== DAILY_EXCEPT) return words.get(DAILY)!;
    return words.get((type === LOOP ? ROUNDS[round] : undefined) ?? KINDS[type!] ?? -1) ?? "";
  };
  return (row) => {
    const [from, to, price] = [people.get(row.startNpc!), people.get(row.finishNpc!), PRICES[row.rt!]];
    const surprise = (row.aScriptText ?? "").trim();
    return {
      type: Number(row.type), kind: kindOf(row), color: Math.max(0, Number(row.color)), pays: Number(row.moneyType),
      ...(row.type === LOOP ? { loop: Number(row.subType?.split("-")[1]) } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}),
      ...(price && Number(row.rn) > 0 ? { price: [price, Number(row.rn)] as const } : {}), ...(row.at === ONE_OF ? { choose: true as const } : {}), ...(row.at === BY_CLASS ? { byClass: true as const } : {}), ...(surprise.length > 3 ? { surprise } : {}),
    };
  };
}
/** What people earn by level. The original sets the price of healing by it. */
export const incomes = (): readonly number[] => {
  const all: number[] = [];
  for (const [, level, sum] of readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8").matchAll(/BASIC_GET_MONEY\[(\d+)\] = (\d+);/g)) all[Number(level)] = Number(sum);
  return all;
};
