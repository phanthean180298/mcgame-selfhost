import { expect, test } from "vitest";
import type { Dict } from "../src/game/battle.ts";
import { sublimedOf, type Owned } from "../src/game/items.ts";
import { md5 } from "../src/net/md5.ts";
import { Workshop, type Craft } from "../src/game/workshop.ts";
import { elementProblem, isPaid, partsOf, pilesAt, RefitWorkshop, smallPrice, sublimeGift, sublimePrice, wayLevels, wayProblem, waySilver, wayWords } from "../src/game/workshopRefit.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: true, template: 34, place: 2101, count: 1, color: 3, stars: 0, prefix: 1, bound: true, bonuses: [], ...news });
const needs = [[24, 4], [18, 2], [24, 1]] as const;
const craft = {
  refits: { 34: [60, 232, 1, needs], 232: [70, 0, 0, needs], 5: [60, 0, 1, [[0, 0], [0, 0], [0, 0]]], 40: [40, 0, 1, needs] },
  sublime: { gear: [[2, 3, 100, 9, 7, 36, 4, 0.04], [4, 5, 90, 18, 14, 72, 8, 0.1]], pet: [[3, 4, 100, 14, 11, 55, 5, 0.05]] },
} as unknown as Craft;
const works = (answers: Readonly<Record<string, Dict>>) => {
  const calls: unknown[][] = [];
  return { calls, refit: new RefitWorkshop(new Workshop({ ask: (call, ...args) => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? {}); } })) };
};
const pile = (id: number, template: number, color: number, count: number, bound = false): Owned => owned({ id, equipment: false, template, color, count, bound, place: 2101 + id });
const things = (...all: readonly Owned[]) => new Map(all.map((one) => [one.id, one]));

test("which material a next level or a new quality takes", () => {
  expect(wayLevels("level", owned({}), craft)).toEqual([4, 5, 6]);
  expect(wayLevels("quality", owned({}), craft)).toEqual([5]);
  expect(wayLevels("level", owned({ color: 4 }), craft)).toEqual([5, 6]);
  expect([waySilver("level", owned({}), craft), waySilver("quality", owned({}), craft)]).toEqual([49_000, 36_000]);
  expect([wayWords("level", owned({}), 5), wayWords("quality", owned({}), 5)]).toEqual(["Thành trang bị tím Trác Việt.", "Thành trang bị tím Trác Việt, giảm 1 sao."]);
  expect(wayProblem("level", owned({}), craft)).toBeUndefined();
  for (const one of [owned({ bound: false }), owned({ color: 2 }), owned({ template: 232 })]) expect(wayProblem("level", one, craft)).toBeTypeOf("string");
  expect(wayProblem("quality", owned({ template: 5 }), craft)).toBeTypeOf("string");
});
test("piles are of one level, locked ones first, and one pile may serve two needs", () => {
  const all = things(pile(2, 24, 3, 5), pile(3, 18, 3, 2), pile(4, 18, 3, 9, true), pile(5, 24, 4, 99));
  expect(pilesAt(needs, 4, all).map((one) => one?.id)).toEqual([2, 4, 2]);
  expect(isPaid(needs, pilesAt(needs, 4, all))).toBe(true);
  expect(isPaid(needs, pilesAt(needs, 4, things(pile(2, 24, 3, 4), pile(3, 18, 3, 2))))).toBe(false);
  expect(isPaid(needs, pilesAt(needs, 5, all))).toBe(false);
});
test("signature, element and locked numbers take one material of the recipe", () => {
  expect(smallPrice("name", owned({}), craft)).toEqual({ template: 24, least: 4, silver: 10_000 });
  expect(smallPrice("element", owned({ color: 0 }), craft)).toEqual({ template: 24, least: 5, silver: 30_000 });
  expect(smallPrice("bind", owned({ color: 1 }), craft)).toEqual({ template: 18, least: 5, silver: 30_000 });
  for (const [what, one] of [["name", owned({ color: 2 })], ["bind", owned({ color: 0 })], ["element", owned({ bound: false })], ["element", owned({ template: 5 })]] as const) expect(smallPrice(what, one, craft)).toBeTypeOf("string");
});
test("what comes back is one level below what made the quality, never level 6", () => {
  const levels = [[1, 1], [2, 1], [3, 1], [3, 5], [4, 5]].map(([color, prefix]) => { const parts = partsOf(owned({ color: color!, prefix: prefix! }), craft); return typeof parts === "string" ? parts : parts.color + 1; });
  expect(levels).toEqual([1, 2, 3, 4, 5]);
  for (const one of [owned({ color: 0 }), owned({ place: 3 }), owned({ template: 5 })]) expect(partsOf(one, craft)).toBeTypeOf("string");
});
test("sublimation is for the best orange gear of level 50 and purple pet gear", () => {
  const best = owned({ color: 4, prefix: 5 });
  expect(sublimePrice(best, craft, false)).toEqual({ count: 2, rate: 100 });
  expect(sublimePrice(owned({ color: 4, prefix: 5, template: 232, sublime: { level: 1, bonus: 3, element: 0 } }), craft, false)).toEqual({ count: 5, rate: 93 });
  expect(sublimePrice(owned({}), craft, true)).toEqual({ count: 3, rate: 100 });
  for (const one of [owned({ color: 4, prefix: 4 }), owned({ color: 4, prefix: 5, template: 40 }), { ...best, place: 3 }, { ...best, bound: false }, { ...best, sublime: { level: 2, bonus: 0, element: 0 } }]) expect(sublimePrice(one, craft, false)).toBeTypeOf("string");
  expect([elementProblem(best, craft, false) === undefined, elementProblem({ ...best, sublime: { level: 1, bonus: 0, element: 0 } }, craft, false)]).toEqual([false, undefined]);
  expect(sublimeGift(best, 1, craft, false)).toEqual({ all: [[4, 9], [5, 7]], share: 0.04, attacks: true });
  expect(sublimeGift(owned({ template: 232 }), 1, craft, false).all).toEqual([[1, 36], [11, 4]]);
  expect([sublimedOf('{"sublimeId":2,"sublimeAdd":1,"sublimeElement":6}'), sublimedOf("{bad"), sublimedOf("")]).toEqual([{ level: 2, bonus: 1, element: 6 }, undefined, undefined]);
});
test("the calls are those of the original", async () => {
  const { calls, refit } = works({ changeLevel: { f: true }, changePrefix: { f: true, oldEquIns: { id: 1, type: 18, color: 3 }, equIns: { id: 1, type: 18, color: 4 } }, sureChangePrefix: { f: true }, changeBind: { f: true, mainProp1: 4, b11: 7, mainProp2: 0, b12: 0 }, sureChangeBind: { f: "sure" }, sublimeEquip: { itemId: 1, flagStr: '{"sublimeId":1}' } });
  await refit.level(1, [pile(2, 24, 3, 5), undefined, pile(4, 24, 3, 5)]);
  expect((await refit.quality(1, [pile(2, 24, 4, 5)])).after.color).toBe(4);
  await refit.keepQuality(true);
  expect(await refit.bind(1, 3)).toEqual([[4, 7]]);
  await refit.keepBind(true);
  await refit.apart(1, "abc");
  expect(await refit.sublime(1, 9, false)).toBe(1);
  expect(calls).toEqual([
    ["changeLevel", { e: 1, i1: { idx: 2, flag: false }, i3: { idx: 4, flag: false } }], ["changePrefix", { e: 1, i1: { idx: 2, flag: false } }], ["sureChangePrefix", 1],
    ["changeBind", 1, 3, false], ["sureChangeBind", 1], ["equResolve", 1, md5("abc")], ["sublimeEquip", 1, 9, false]]);
});
test("a refusal is an error, and turning an offer down is not", async () => {
  const { refit } = works({ sureChangeElement: { f: "false" } });
  await expect(refit.name(1, 2)).rejects.toThrow();
  await expect(refit.turn(1, 2, 3, true)).rejects.toThrow();
  await expect(refit.keepElement(true)).rejects.toThrow();
  await expect(refit.keepElement(false)).resolves.toBeUndefined();
});
