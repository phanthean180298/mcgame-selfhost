/** What the quest window of the original tells beside the story: the kind of a quest, who gives it, who takes it, and what it costs. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { LoopRow, OpenQuest } from "../../src/game/questBook.ts";
import type { Person, QuestFacts } from "../../src/ui/data.ts";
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
const PRICES: Readonly<Record<string, string>> = { 1: "Ngân phiếu", 2: "Bạc", 3: "Kim phiếu", 4: "Vàng", 10: "Chiến tích", 11: "Điểm Năng Lượng", 13: "Điểm Năng Nổ" };
/** One material and points of the activity book for Kim Phiếu, at the merchant guild. The server holds the factor of what it pays. */
const [EXCHANGE_PAYS, EXCHANGE_PRICE] = ["3", "13"];
const EXCHANGE_RULE = "internal/application/quest/material_exchange.go";

function persons(): ReadonlyMap<string, Person> {
  const maps = new Map(rowsOf("TBL_MAP").map(({ id, name }) => [id!, (name ?? "").trim()]));
  return new Map(rowsOf("TBL_NPC").map(({ id, name, posMapId, posX, posY }) => [id!, [name!.trim(), maps.get(posMapId!) ?? "", Number(id), Number(posMapId), Number(posX), Number(posY)]]));
}
export function questFacts(): (row: Row) => QuestFacts {
  const read = (path: string): string => readFileSync(join(ROOT, "docs/client", path), "utf8");
  const words = new Map([...read("config/Language.as").matchAll(/QUESTGUIDE_S\[(\d+)\] = "([^"]*)"/g)].map(([, at, word]) => [Number(at), word!.replace(...MISSPELT)]));
  const dungeons = new Set([.../DUPLICATE_TASK_IDS:Object = \{([^}]*)\}/.exec(read("predef/GamePredef.as"))![1]!.matchAll(/"(\d+)"/g)].map(([, id]) => id!));
  const people = persons();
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
/** An exchange pays what the server pays, and its story names the same sum. */
export const isExchange = (row: Row): boolean => row.type === ACTIVITY && row.moneyType === EXCHANGE_PAYS && row.rt === EXCHANGE_PRICE;
export function exchanged(): (row: Row) => Row {
  const times = Number(/materialExchangeTimes = (\d+)/.exec(readFileSync(join(ROOT, EXCHANGE_RULE), "utf8"))![1]);
  return (row) => {
    if (!isExchange(row)) return row;
    const sum = String(Number(row.moneyNum) * times);
    return { ...row, moneyNum: sum, startText: (row.startText ?? "").replace(`đổi lấy ${row.moneyNum} kim phiếu`, `đổi lấy ${sum} kim phiếu`) };
  };
}
/** The quests the original looks through for its list "Có thể nhận": first steps, the main story, the side stories and growing up. */
const OPEN_KINDS: ReadonlySet<string> = new Set(["1", "2", "4", "10"]);
export function openQuests(): readonly OpenQuest[] {
  const before = new Map<string, (readonly [kind: number, id: number, count: number, table: number])[]>();
  for (const { qid, kind, itemId, num, type } of rowsOf("TBL_QUEST_PRE")) if (kind) before.set(qid!, [...(before.get(qid!) ?? []), [Number(kind), Number(itemId), Number(num), Number(type)]]);
  return rowsOf("TBL_QUEST").filter(({ type }) => OPEN_KINDS.has(type!)).map((row) => ({
    id: Number(row.id), type: Number(row.type), name: row.name!, color: Math.max(0, Number(row.color)), least: Number(row.minLevel), most: Number(row.maxLevel), gender: Number(row.gender),
    ...(Number(row.isRebirth) > 0 ? { reborn: true as const } : {}), ...(row.reqClass === "all" ? {} : { jobs: (row.reqClass ?? "").split("|").filter(Boolean).map(Number) }),
    ...(row.preQuestType === ONE_OF ? { anyBefore: true as const } : {}), ...(before.has(row.id!) ? { before: before.get(row.id!)! } : {}),
  }));
}
/** The rounds of quests with their rules, and who opens them. */
export function loopRows(): Readonly<Record<string, LoopRow>> {
  const people = persons();
  return Object.fromEntries(rowsOf("TBL_QUEST_LOOP").map(({ id, name, num, info, minLevel, maxLevel, refresh, nid }) => {
    const giver = people.get(nid!);
    const words = (info ?? "").replace(/\\r/g, "\n");
    const row: LoopRow = giver ? [name!, Number(num), words, Number(minLevel), Number(maxLevel), Number(refresh), giver] : [name!, Number(num), words, Number(minLevel), Number(maxLevel), Number(refresh)];
    return [id!, row];
  }));
}
/** What people earn by level. The original sets the price of healing by it. */
export const incomes = (): readonly number[] => {
  const all: number[] = [];
  for (const [, level, sum] of readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8").matchAll(/BASIC_GET_MONEY\[(\d+)\] = (\d+);/g)) all[Number(level)] = Number(sum);
  return all;
};
