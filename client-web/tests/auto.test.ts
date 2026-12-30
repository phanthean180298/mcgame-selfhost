import { expect, test } from "vitest";
import { canPlay, mayTake, nextJob, reachFrom, ScrollSteps, THE_BOARD, waresOf, type AutoData, type QuestRule, type Situation } from "../src/game/auto.ts";
import { Step, type Progress } from "../src/game/quests.ts";
import { QuestState } from "../src/game/talk.ts";

const [HOME, FIELD, ISLAND] = [1, 2, 3];
const [GIVER, GUIDE, RIVAL, HOST] = [10, 11, 12, 13];
const [FIRST, SECOND, SIDE, ROUND, DEMON] = [100, 101, 102, 200, 16];
const [NOTE, FAR, SWAP] = [300, 301, 400];
const [MAIN, WORLD, LOOP, BOARD] = [2, 4, 7, 9];
const rule = (type: number, over: Partial<{ least: number; most: number; reborn: number; classes: readonly number[]; mode: number; before: readonly number[]; carried: readonly (readonly [number, number])[] }> = {}): QuestRule =>
  [type, over.least ?? 1, over.most ?? 0, over.reborn ?? 0, over.classes ?? [], over.mode ?? 0, over.before ?? [], over.carried ?? [], GIVER, GIVER];
const data: AutoData = {
  quests: { [FIRST]: rule(MAIN), [SECOND]: rule(MAIN, { mode: 1, before: [FIRST] }), [SIDE]: rule(WORLD), [NOTE]: rule(BOARD), [FAR]: rule(BOARD), [ROUND]: rule(LOOP), [SWAP]: rule(6, { least: 40 }) },
  foes: { [SIDE]: [RIVAL] }, drops: { [FIRST]: { 7: [55] } },
  rides: { [HOME]: [[GUIDE, ISLAND, 0, 100]] },
  people: { [GIVER]: [HOME, 5, 5, "A"], [GUIDE]: [HOME, 9, 9, "B"], [RIVAL]: [ISLAND, 3, 3, "C"], [HOST]: [HOME, 1, 1, "D"] },
  loops: { [DEMON]: [HOST, 10, 50, 160] }, rounds: { [ROUND]: DEMON }, bosses: { [ROUND]: [99, [FIELD], 0, 70, 80] },
  exchanges: { [SWAP]: [22, 3, 6] }, prey: { [SIDE]: [55] }, needs: { [NOTE]: [[Step.kill, 55, 3]], [FAR]: [[Step.kill, 56, 3]] }, sellers: { 4: [HOST] }, handbook: { bosses: [[900, 5, 0, "Gà"], [901, 4, 1, "Rồng"]] }, flights: [],
};
const ways = { [HOME]: [[0, FIELD, 0, 0]], [FIELD]: [[0, HOME, 0, 0]] } as unknown as Parameters<typeof reachFrom>[0];
const hunts = { 55: [FIELD] };
const quest = (id: number, state: number, steps: readonly object[] = []): Progress => ({ id, state, npc: GIVER, steps }) as unknown as Progress;
const now = (over: Partial<Situation> = {}): Situation => ({
  map: HOME, self: { level: 60, classId: 1 }, quests: [], done: new Set(), skipped: new Set(), closed: new Set(), programs: ["main"], countOf: () => 0, carries: () => 0, dungeons: { chosen: [], sweeps: undefined }, materialsOf: () => 0, points: 0, wares: new Map(), pay: { silver: "money", gold: "gold" },
  reach: reachFrom(ways, data.rides, HOME, 1000), ...over,
});

test("money decides whether a guide counts as a way", () => {
  expect(reachFrom(ways, data.rides, HOME, 1000).get(ISLAND)?.first).toEqual({ by: "ride", npc: GUIDE, to: ISLAND, choice: 0, cost: 100 });
  expect(reachFrom(ways, data.rides, HOME, 99).has(ISLAND)).toBe(false);
  expect(reachFrom(ways, data.rides, HOME, 0).get(FIELD)?.first).toEqual({ by: "foot", to: FIELD });
});

test("a quest is only taken when the server would give it", () => {
  const may = (one: QuestRule, done: readonly number[] = [], level = 60, carried = 0): boolean => mayTake(one, { level, classId: 1 }, new Set(done), () => carried);
  expect(may(rule(MAIN, { least: 61 }))).toBe(false);
  expect(may(rule(MAIN, { most: 59 }))).toBe(false);
  expect(may(rule(MAIN, { reborn: 1 }))).toBe(false);
  expect(may(rule(MAIN, { classes: [2] }))).toBe(false);
  expect(may(rule(MAIN, { carried: [[5, 2]] }), [], 60, 1)).toBe(false);
  expect(may(rule(MAIN, { mode: 1, before: [1, 2] }), [1])).toBe(false);
  expect(may(rule(MAIN, { mode: 2, before: [1, 2] }), [1])).toBe(true);
});

test("the story is taken, hunted, handed in and followed up", () => {
  expect(nextJob(now(), data, hunts)).toEqual({ act: "take", quest: FIRST, npc: GIVER, map: HOME });
  const wanted = { kind: Step.collect, target: 7, done: 0, need: 3 };
  expect(nextJob(now({ quests: [quest(FIRST, 103, [wanted])] }), data, hunts)).toEqual({ act: "hunt", quest: FIRST, target: 7, map: FIELD });
  expect(nextJob(now({ quests: [quest(FIRST, QuestState.done)] }), data, hunts)).toEqual({ act: "finish", quest: FIRST, npc: GIVER, map: HOME });
  expect(nextJob(now({ done: new Set([FIRST]) }), data, hunts)).toMatchObject({ act: "take", quest: SECOND });
  expect(nextJob(now({ done: new Set([FIRST, SECOND]) }), data, hunts)).toBeUndefined();
});

test("people are fought where they stand, and a failed quest is left alone", () => {
  const quests = [quest(SIDE, 103, [{ kind: Step.kill, target: 1, done: 0, need: 1 }])];
  expect(nextJob(now({ quests, programs: ["side"] }), data, hunts)).toEqual({ act: "fight", quest: SIDE, npc: RIVAL, map: ISLAND });
  expect(nextJob(now({ quests, programs: ["side"], skipped: new Set([SIDE]) }), data, hunts)).toBeUndefined();
});

test("a loop is asked for, its boss is fought, and a closed loop makes room for the next program", () => {
  expect(nextJob(now({ programs: ["demon", "main"] }), data, hunts)).toEqual({ act: "loop", quest: DEMON, npc: HOST, map: HOME });
  const quests = [quest(ROUND, 103, [{ kind: Step.kill, target: 1, done: 0, need: 1 }])];
  expect(nextJob(now({ quests, programs: ["demon"] }), data, hunts)).toEqual({ act: "boss", quest: ROUND, npc: 99, at: [70, 80], map: FIELD });
  expect(nextJob(now({ programs: ["demon", "main"], closed: new Set([DEMON]) }), data, hunts)).toMatchObject({ act: "take", quest: FIRST });
  expect(nextJob(now({ programs: ["demon"], self: { level: 49 } }), data, hunts)).toBeUndefined();
});

test("a wanted pet is caught where it lives", () => {
  const quests = [quest(SIDE, 103, [{ kind: Step.pet, target: 55, done: 0, need: 1 }])];
  expect(nextJob(now({ quests, programs: ["side"] }), data, hunts)).toEqual({ act: "catch", quest: SIDE, target: 55, map: FIELD });
  const rare = [quest(SECOND, 103, [{ kind: Step.pet, target: 55, done: 0, need: 1 }])];
  expect(nextJob(now({ quests: rare, done: new Set([FIRST]) }), data, hunts)).toBeUndefined();
});
test("things are bought for silver only, and only with enough of it", () => {
  const [silver, gold] = [[70, 0, 9, [[-1, 20]], 0, 0, []], [71, 0, 9, [[-2, 1]], 0, 0, []]] as const;
  const wares = waresOf({ people: { 4: [gold, silver] }, big: [], currencies: {} }, data.sellers);
  const quests = [quest(SIDE, 103, [{ kind: Step.collect, target: 9, done: 1, need: 3 }])];
  const ask = (money: number, on = wares): unknown => nextJob(now({ quests, programs: ["side"], wares: on, self: { level: 60, money } }), data, hunts);
  expect(ask(40)).toEqual({ act: "buy", quest: SIDE, npc: HOST, good: silver, count: 2, map: HOME });
  expect(ask(39)).toBeUndefined();
  expect(ask(40, new Map())).toBeUndefined();
});
test("the board is asked last, and only playable quests are wanted from it", () => {
  expect(nextJob(now({ programs: ["board"] }), data, hunts)).toMatchObject({ act: "board" });
  expect(nextJob(now({ programs: ["board"], closed: new Set([THE_BOARD]) }), data, hunts)).toBeUndefined();
  expect([NOTE, FAR].map((id) => canPlay(id, data, hunts, now()))).toEqual([true, false]);
  expect(canPlay(NOTE, data, hunts, now({ skipped: new Set([NOTE]) }))).toBe(false);
});
test("whoever carries a scroll flies to every map it leads to, even the next one", () => {
  const long = { 1: [[0, 2, 0, 0]], 2: [[0, 3, 0, 0]], 3: [[0, 4, 0, 0]] } as unknown as Parameters<typeof reachFrom>[0];
  expect([2, 3].map((map) => reachFrom(long, {}, 1, 0, [2, 3]).get(map)?.first)).toEqual([{ by: "scroll", to: 2 }, { by: "scroll", to: 3 }]);
  expect(reachFrom(long, {}, 1, 0, [3]).get(4)?.first).toEqual({ by: "scroll", to: 3 });
  expect(reachFrom(long, {}, 1, 0, [3]).get(2)?.first).toEqual({ by: "foot", to: 2 });
});
test("in a group a scroll is kept for a long way", () => {
  const long = { 1: [[0, 2, 0, 0]], 2: [[0, 3, 0, 0]], 3: [[0, 4, 0, 0]] } as unknown as Parameters<typeof reachFrom>[0];
  const reach = reachFrom(long, {}, 1, 0, [2, 3, 4], ScrollSteps.grouped);
  expect([2, 3, 4].map((map) => reach.get(map)?.first?.by)).toEqual(["foot", "foot", "scroll"]);
  expect(reachFrom(long, {}, 1, 0).get(4)?.first?.by).toBe("foot");
});

test("a material is exchanged only with the right colour in the bag, enough points and once a day", () => {
  const ask = (over: Partial<Situation> = {}): unknown => nextJob(now({ programs: ["exchange"], points: 6, materialsOf: (item, color) => (item === 22 && color === 3 ? 1 : 0), ...over }), data, hunts);
  expect(ask()).toEqual({ act: "take", quest: SWAP, npc: GIVER, map: HOME });
  expect(ask({ quests: [quest(SWAP, QuestState.done)] })).toEqual({ act: "finish", quest: SWAP, npc: GIVER, map: HOME });
  expect(ask({ points: 5 })).toBeUndefined();
  expect(ask({ quests: [quest(SWAP, QuestState.done)], points: 5 })).toBeUndefined();
  expect(ask({ materialsOf: (_, color) => (color === 4 ? 9 : 0) })).toBeUndefined();
  expect(ask({ done: new Set([SWAP]) })).toBeUndefined();
  expect(ask({ self: { level: 39, classId: 1 } })).toBeUndefined();
  expect(ask({ programs: ["main", "side"], done: new Set([FIRST, SECOND, SIDE]) })).toBeUndefined();
});
