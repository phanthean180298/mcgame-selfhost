/** What the automatic player has to know: who gives and takes every quest, where these people stand, where wanted things drop, and the paid rides between maps. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AutoData, Boss, Exchange, Need, QuestRule, Ride } from "../../src/game/auto.ts";
import { Corridor, guardOf, isRoom, Tower } from "../../src/game/climbs.ts";
import type { Handbook } from "../../src/game/handbook.ts";
import { Step } from "../../src/game/quests.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";
import { isExchange } from "./quests.ts";

const [ITEM_TABLE, ITEM, CREATURE, PET] = ["29", "1", "2", "3"];
const BOARD = "9";
const STEPS: Readonly<Record<string, number>> = { [ITEM]: Step.collect, [CREATURE]: Step.kill, [PET]: Step.pet };
/** Asks for a pet of any quality: the lowest band of growth starts here. */
const ANY_QUALITY = 1;
const TRAVEL = "9";
/** People one fights for a quest. Their sub type lists the quests. */
const FIGHTERS = new Set(["10", "19", "20"]);
const count = (value: string | undefined): number => Number(value) || 0;
const listed = (value: string | undefined): readonly number[] => (value ?? "").split("|").map(Number).filter((one) => one > 0);

function groupBy(rows: readonly Row[], keyOf: (row: Row) => string): ReadonlyMap<string, readonly Row[]> {
  const all = new Map<string, Row[]>();
  for (const row of rows) all.set(keyOf(row), [...(all.get(keyOf(row)) ?? []), row]);
  return all;
}
/** The monsters of the rounds are paired in the server, so they are read there. */
function roundsOf(people: ReadonlyMap<string, Row>): { readonly bosses: Readonly<Record<string, Boss>>; readonly trials: Readonly<Record<string, readonly number[]>> } {
  const code = (name: string): string => readFileSync(join(ROOT, "internal/application/quest", name), "utf8");
  const bosses = [...code("loop_boss.go").matchAll(/^\s*(\d+): \{NpcID: (\d+)(?:, ItemID: (\d+))?(?:, Maps: \[\]int\{([\d, ]+)\})?\}/gm)].map(([, quest, npc, order, maps]) => {
    const { posX, posY } = people.get(npc!) ?? {};
    return [quest!, [Number(npc), (maps ?? "").split(",").map(Number).filter((map) => map > 0), count(order), count(posX), count(posY)]] as const;
  });
  const trials = [...code("loop_trial.go").matchAll(/^\s*(\d+): (\d+),/gm)].map(([, npc, quest]) => [quest!, [Number(npc)]] as const);
  return { bosses: Object.fromEntries(bosses), trials: Object.fromEntries(trials) };
}
/** Five qualities make one colour, as in "ColorFromQuality" of the server. */
const QUALITIES = 5;
export function exchangesOf(quests: readonly Row[], needs: ReadonlyMap<string, readonly Row[]>): Readonly<Record<string, Exchange>> {
  return Object.fromEntries(quests.filter(isExchange).map(({ id, rn }) => {
    const wanted = needs.get(id!) ?? [];
    if (wanted.length !== 1 || count(wanted[0]!.num) !== 1) throw new Error(`Exchange ${id} does not ask for one material.`);
    return [id!, [count(wanted[0]!.itemId), Math.ceil(count(wanted[0]!.q) / QUALITIES), count(rn)] as const];
  }));
}
/** The bosses of the handbook as the server has them. How often each may be fought comes with its answer. */
function handbookOf(people: ReadonlyMap<string, Row>): Handbook {
  const code = readFileSync(join(ROOT, "internal/domain/activity/boss_config.go"), "utf8");
  const list = (name: string, strong: 0 | 1): Handbook["bosses"] => {
    const ids = [...(new RegExp(`${name} = \\[\\]int\\{([^}]*)\\}`).exec(code)?.[1] ?? "").matchAll(/\d+/g)].map(([id]) => id);
    if (ids.length === 0) throw new Error(`No bosses called ${name} in boss_config.go.`);
    return ids.flatMap((id) => { const row = people.get(id); return row ? [[Number(id), count(row.lv), strong, (row.name ?? "").replace(/\s*\(lv\d+\)$/i, "").trim()] as const] : []; });
  };
  return { bosses: [...list("commonBosses", 0), ...list("superBosses", 1)] };
}
/** The place in the list is the number the server wants, so empty places count too. */
function ridesOf(guides: readonly Row[], maps: ReadonlySet<string>): Readonly<Record<string, readonly Ride[]>> {
  const rides: Record<string, Ride[]> = {};
  for (const { id, posMapId, funcInfo } of guides) for (const [choice, way] of (funcInfo ?? "").split("|").entries()) {
    const [to, , cost, x, y] = way.split(",").map((part) => part.trim());
    if (!maps.has(to!) || x === undefined || y === undefined || to === posMapId) continue;
    rides[posMapId!] = [...(rides[posMapId!] ?? []), [Number(id), Number(to), choice, count(cost)]];
  }
  return rides;
}

export function packAuto(save: (name: string, data: string) => void): void {
  const maps = new Set(rowsOf("TBL_MAP").map(({ id }) => id!));
  const people = rowsOf("TBL_NPC").filter(({ posMapId }) => maps.has(posMapId!));
  const quests = rowsOf("TBL_QUEST");
  const byQuest = (table: string): ReadonlyMap<string, readonly Row[]> => groupBy(rowsOf(table), ({ qid }) => qid!);
  const [before, needs] = [byQuest("TBL_QUEST_PRE"), byQuest("TBL_QUEST_REQUIRE")];

  const rules: Record<string, QuestRule> = {};
  for (const row of quests) {
    const pre = before.get(row.id!) ?? [];
    rules[row.id!] = [count(row.type), count(row.minLevel), count(row.maxLevel), count(row.isRebirth), listed(row.reqClass), count(row.preQuestType),
      pre.filter(({ kind }) => kind === CREATURE).map(({ itemId }) => count(itemId)),
      pre.filter(({ kind }) => kind === ITEM).map(({ itemId, num }) => [count(itemId), Math.max(1, count(num))]),
      count(row.startNpc), count(row.finishNpc)];
  }
  const everyone = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const { bosses, trials } = roundsOf(everyone);
  const foes: Record<string, readonly number[]> = { ...trials };
  for (const { id, type, subType } of people) if (FIGHTERS.has(type!)) for (const quest of listed(subType)) foes[quest] = [...(foes[quest] ?? []), Number(id)];

  const roaming = new Set(rowsOf("TBL_MAP_CREATURE").filter(({ mid }) => maps.has(mid!)).map(({ cid }) => cid!));
  const loot = groupBy(rowsOf("TBL_CREATURE_LOOT").filter(({ type, cid, rate }) => type === ITEM_TABLE && roaming.has(cid!) && count(rate) > 0), ({ itemId }) => itemId!);
  const drops: Record<string, Record<string, readonly number[]>> = {};
  for (const [quest, rows] of needs) for (const { itemId, kind, type } of rows) {
    if (kind !== ITEM || type !== ITEM_TABLE) continue;
    const from = (loot.get(itemId!) ?? []).filter(({ qid }) => count(qid) <= 0 || qid === quest).map(({ cid }) => Number(cid));
    if (from.length > 0) drops[quest] = { ...drops[quest], [itemId!]: [...new Set(from)] };
  }
  /** The column holds how hard a creature is to catch, and 0 for those that never are. */
  const catchable = new Set(rowsOf("TBL_CREATURE").filter((row) => count(row.catchable) > 0 && roaming.has(row.id!)).map(({ id }) => id!));
  const prey: Record<string, readonly number[]> = {};
  for (const [quest, rows] of needs) {
    const pets = rows.filter(({ kind, itemId, q }) => kind === PET && catchable.has(itemId!) && Number(q) <= ANY_QUALITY).map(({ itemId }) => Number(itemId));
    if (pets.length > 0) prey[quest] = pets;
  }
  const board = Object.fromEntries(quests.filter(({ type }) => type === BOARD).map(({ id }) => [id!, (needs.get(id!) ?? []).map(({ kind, itemId, num }): Need => [STEPS[kind!] ?? 0, count(itemId), Math.max(1, count(num))])]));
  const sellers: Record<string, readonly number[]> = {};
  for (const { id, shopId } of people) if (count(shopId) > 0) sellers[shopId!] = [...(sellers[shopId!] ?? []), Number(id)];
  const loops = Object.fromEntries(rowsOf("TBL_QUEST_LOOP").map(({ id, nid, num, minLevel, maxLevel }) => [id!, [count(nid), count(num), count(minLevel), count(maxLevel)] as const]));
  const LOOP = /^7-(\d+)$/;
  const rounds = Object.fromEntries(quests.flatMap(({ id, subType }) => { const loop = LOOP.exec(subType ?? "")?.[1]; return loop && loop in loops ? [[id!, Number(loop)]] : []; }));
  const wanted = new Set([...Object.values(loops).map(([npc]) => npc), ...Object.values(rules).flatMap((rule) => [rule[8], rule[9]]), ...Object.values(foes).flat(), ...Object.values(sellers).flat()]);
  for (const keeper of [Tower.porter, Tower.keeper, Corridor.gate]) wanted.add(keeper);
  for (const { id, posMapId } of people) if (isRoom(Number(posMapId)) && guardOf(Number(posMapId)) === Number(id)) wanted.add(Number(id));
  const guides = people.filter(({ type }) => type === TRAVEL);
  for (const { id } of guides) wanted.add(Number(id));
  const data: AutoData = {
    quests: rules, exchanges: exchangesOf(quests, needs), foes, drops, loops, rounds, bosses, prey, sellers, handbook: handbookOf(everyone), flights: rowsOf("TBL_MAP").filter(({ t }) => count(t) > 0).map(({ id }) => Number(id)), needs: board, rides: ridesOf(guides, maps),
    people: Object.fromEntries(people.filter(({ id }) => wanted.has(Number(id))).map(({ id, posMapId, posX, posY, name }) => [id!, [Number(posMapId), count(posX), count(posY), (name ?? "").trim()]])),
  };
  save("data/auto.json", JSON.stringify(data));
}
