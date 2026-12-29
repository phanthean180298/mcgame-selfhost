import { expect, test } from "vitest";
import type { Dict } from "../src/game/battle.ts";
import type { Owned } from "../src/game/items.ts";
import { Workshop, type Craft } from "../src/game/workshop.ts";
import { chargeOf, lineColor, lineLeast, lockAt, MagicWorkshop, magicOf, moveCost, moveProblem, rankOf, refineProblem, refineStones, refund, resetProblem, spiritFor, topOf } from "../src/game/workshopMagic.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: true, template: 1348, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: true, bonuses: [], ...news });
const craft = { magic: { 1348: [1, -1, 1618, 46], 1431: [0, 2, 0, 0], 1418: [0, 0, 0, 0] }, charges: { 1348: [[1462, 41, 10, 100_000, 100], [1468, 41, 10, 200_000, 90]] } } as unknown as Craft;
const works = (answers: Readonly<Record<string, Dict>>) => {
  const calls: unknown[][] = [];
  const ask = (call: string, ...args: readonly unknown[]): Promise<Dict> => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? {}); };
  return { calls, magic: new MagicWorkshop(new Workshop({ ask }), { askFor: (news, call, ...args) => { calls.push([call, ...args]); return Promise.resolve(answers[news] ?? {}); } }) };
};

test("spirit points follow the table of the original", () => {
  expect([spiritFor(0), spiritFor(19), spiritFor(20)]).toEqual([400_000, 168_192_000, 0]);
  expect([moveCost(1), moveCost(0), refund(0), refund(2)]).toEqual([40_000, 0, 0, 476_800]);
});
test("a rank is a share of the full number", () => {
  expect([rankOf(0, 1618), rankOf(485, 1618), rankOf(486, 1618), rankOf(1456, 1618), rankOf(1600, 1618), rankOf(3236, 1618)]).toEqual([0, 1, 2, 7, 7, 8]);
  expect(topOf([1, -1, 1618, 46])).toEqual([[1, 1456], [11, 41]]);
});
test("rank 8 needs level 20 and full numbers, then takes the next charge", () => {
  const best = owned({ stars: 20, bonuses: [[1, 1456], [11, 41]] });
  expect(chargeOf(best, craft)).toEqual([1462, 41, 10, 100_000, 100]);
  expect(chargeOf({ ...best, bonuses: [[1, 1462], [11, 41]] }, craft)).toEqual([1468, 41, 10, 200_000, 90]);
  for (const poor of [{ ...best, stars: 19 }, { ...best, bound: false }, { ...best, bonuses: [[1, 1455], [11, 41]] as const }, { ...best, bonuses: [[1, 1468], [11, 41]] as const }]) expect(typeof chargeOf(poor, craft)).toBe("string");
});
test("each work takes its own kind of weapon", () => {
  const things = new Map([owned({ id: 1 }), owned({ id: 2, template: 1431, place: 16 }), owned({ id: 3, template: 1418, place: 301 }), owned({ id: 4, template: 9 })].map((one) => [one.id, one]));
  expect((["main", "sub", "any"] as const).map((kind) => magicOf(things, craft, kind).map(({ id }) => id))).toEqual([[1], [2], [2, 1]]);
  expect([refineProblem(owned({ template: 1431 }), craft), typeof refineProblem(owned({ template: 1418 }), craft), typeof refineProblem(owned({ template: 1431, bound: false }), craft)]).toEqual([undefined, "string", "string"]);
  expect([typeof resetProblem(owned({ stars: 4 })), resetProblem(owned({ stars: 5 }))]).toEqual(["string", undefined]);
  const [good, poor] = [owned({ id: 1, bonuses: [[1, 900]] }), owned({ id: 2, bonuses: [[1, 500]] })];
  expect([moveProblem(good, poor), typeof moveProblem(poor, good), typeof moveProblem(good, good)]).toEqual([undefined, "string", "string"]);
});
test("a roll costs one stone a line and one more for each lock", () => {
  const lines = [[1, 1200], [8, 5], undefined] as const;
  expect([[false, false, false], [true, false, false], [true, true, false]].map((locks) => refineStones(lines, locks))).toEqual([2, 3, 0]);
  expect([lineColor([1, 1200]), lineColor([1, 12000]), lineColor([8, 2.1])]).toEqual([0, 3, 1]);
});
test("the calls carry their parts in the order of the original", async () => {
  const { calls, magic } = works({
    mWeaponUpgrade: { succ: true, level: 3 }, magicWeaponResolve: { succ: true, giid: 2330, stackNum: 4 }, magicWeaponResetSkill: { succ: true, sid: 77 }, getMWSkills: { 1: 40, 2: 50, 3: 0 }, MWTrans: { succ: true },
    onMagicWeaponResetProp: { newMainPropNum1: 900, newMainPropNum2: 30 }, magicWeaponStage: { update: true, msg: "Được" }, showMWInfo: { flag: { succ0: { propType: 1, propVal: 1500 } } }, activateMWPro: { index: 1, flag: {} },
    succinctMW: { newPro: { succ0: { propType: 8, propVal: 0.7 } } }, showVipSuccinctPanel: { resultArr: { vip0: {}, vip1: { succ1: { propType: 2, propVal: 60 } } } }, onSureSuccinctMW: { f: true },
  });
  expect(await magic.raise(1)).toBe(3);
  expect(await magic.dismantle(9, true, "a")).toEqual([2330, 4]);
  expect(await magic.skills(1)).toEqual([[2, 50]]);
  expect(await magic.rollSkill(1, 5, 2)).toBe(77);
  await magic.move(1, 2, 6, "a");
  expect(await magic.rollNumbers(1, 7)).toEqual([[1, 900], [11, 30]]);
  expect(await magic.charge(1, 8)).toBe("Được");
  expect(await magic.lines(3)).toEqual([[1, 1500], undefined, undefined]);
  await magic.open(3, 1);
  expect(await magic.refine(3, [false, true, true], false)).toEqual([[8, 0.7], undefined, undefined]);
  expect(await magic.refineMany(3, [false, true, true], true)).toEqual([[undefined, undefined, undefined], [undefined, [2, 60], undefined]]);
  await magic.keepLines(1);
  const pass = "0cc175b9c0f1b6a831c399e269772661";
  expect(calls).toEqual([["mWeaponUpgrade", 1], ["magicWeaponResolve", 9, pass, 1], ["getMWSkills", 1], ["magicWeaponResetSkill", 1, 5, 2], ["MWTrans", 1, 2, 6, pass], ["magicWeaponResetProp", 1, 7], ["magicWeaponStage", 1, 8],
    ["showMWInfo", 3], ["activateMWPro", 3, 1], ["succinctMW", 3, [false, true, true], false], ["succinctMWByVip", 3, [false, true, true], true], ["onSureSuccinctMW", 1, 1]]);
});
test("an empty answer is a refusal", async () => {
  const { magic } = works({ MWTrans: { succ: false, msg: "Không được" } });
  await expect(magic.move(1, 2, 3, "a")).rejects.toThrow("Không được");
  await expect(magic.raise(1)).rejects.toThrow();
  await expect(magic.refine(1, [false, false, false], false)).rejects.toThrow();
  await expect(magic.keepLines(0)).rejects.toThrow();
});

test("one line always stays free for the next roll", () => {
  const lines = [[1, 1200], [2, 50], undefined] as const;
  expect(lockAt(lines, [false, false, false], 0)).toEqual([true, false, false]);
  expect(lockAt(lines, [true, false, false], 1)).toBeUndefined();
  expect(lockAt(lines, [true, false, false], 0)).toEqual([false, false, false]);
});

test("a line starts at a tenth of its highest number", () => {
  expect([lineLeast([1, 1200]), lineLeast([8, 2]), lineLeast([27, 1])]).toEqual([1200, 0.5, 0.4]);
});
