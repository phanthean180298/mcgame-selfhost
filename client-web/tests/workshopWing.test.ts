import { expect, test } from "vitest";
import type { Dict } from "../src/game/battle.ts";
import type { Owned } from "../src/game/items.ts";
import { Workshop, type Craft } from "../src/game/workshop.ts";
import { bestNumbers, bindProblem, canRaise, featherMixRate, fitsHole, holePieces, joinRate, mostHoles, mostJoined, raiseRate, removeCost, rollPieces, rollProblem, wingNumbers, wingsOf, WingWorkshop } from "../src/game/workshopWing.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: true, template: 1676, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: true, bonuses: [], ...news });
const craft = {
  wings: { 1675: [150, 550, 1150, 1150, 6], 1676: [300, 1100, 2300, 2300, 6] },
  feathers: { 1: [1401, 1, 3, [1]], 2: [1404, 1, 3, [11]], 3: [1404, 1, 0, [12]], 4: [1404, 1, 0, [13]], 5: [1402, 3, 0, [5]], 6: [1401, 4, 0, [1, 3]], 7: [1401, 4, 0, [1, 3, 4]] },
} as unknown as Craft;
const works = (answers: Readonly<Record<string, Dict>>) => {
  const calls: unknown[][] = [];
  return { calls, wings: new WingWorkshop(new Workshop({ ask: (call, ...args) => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? {}); } })) };
};
const some = (count: number, news: Partial<Owned>): readonly Owned[] => Array.from({ length: count }, (_, index) => owned({ id: index + 2, ...news }));

test("the chance of a joining follows the colour and the kinds", () => {
  const main = owned({ color: 1 });
  expect([joinRate(main, some(4, { color: 1 }), false), joinRate(main, some(4, { color: 1, template: 1681 }), false)]).toEqual([80, 60]);
  expect([joinRate(owned({ color: 3 }), some(4, { color: 3 }), false, 9), joinRate(main, some(4, { color: 1 }), false, 9)]).toEqual([36, 80]);
  for (const [one, others] of [[main, some(3, { color: 1 })], [main, some(4, { color: 2 })], [main, some(4, { color: 1, template: 1675 })], [owned({ color: 4 }), some(4, { color: 4 })]] as const) expect(typeof joinRate(one, others, false)).toBe("string");
});
test("a senior joining takes more wings of one kind", () => {
  const main = owned({ color: 2 });
  expect([joinRate(main, some(4, { color: 2 }), true), joinRate(main, some(10, { color: 2 }), true)]).toEqual([50, 100]);
  for (const others of [some(3, { color: 2 }), some(11, { color: 2 }), some(4, { color: 2, template: 1681 })]) expect(typeof joinRate(main, others, true)).toBe("string");
  expect(typeof joinRate(owned({ color: 1 }), some(4, { color: 1 }), true)).toBe("string");
  expect([1, 2, 3].map(mostJoined)).toEqual([4, 10, 16]);
});
test("holes and new numbers cost what the server takes", () => {
  expect([0, 1, 2, 5, 9].map(holePieces)).toEqual([1, 1, 5, 25, 625]);
  expect([2, 3, 4].map((color) => mostHoles(owned({ color })))).toEqual([4, 6, 10]);
  expect([2, 3, 4].map((color) => rollPieces(owned({ color })))).toEqual([0, 5, 15]);
  expect([rollProblem(owned({ color: 3 })), typeof rollProblem(owned({ color: 2 })), typeof rollProblem(owned({ color: 3, bound: false }))]).toEqual([undefined, "string", "string"]);
  expect([bindProblem(owned({ color: 2 })), typeof bindProblem(owned({ color: 1 }))]).toEqual([undefined, "string"]);
});
test("speed and life grow with the stars, the defences do not", () => {
  expect(wingNumbers(owned({ stars: 1, bonuses: [[11, 300], [1, 1100], [6, 2300]] }))).toEqual([[11, 330], [1, 1210], [6, 2300]]);
  expect(bestNumbers(owned({ color: 4 }), craft)).toEqual({ all: [[11, 1050], [1, 3850], [6, 8050], [7, 8050]], fixed: [[11, 21], [1, 21]] });
});
test("only wings in the bag or worn count", () => {
  const things = new Map([owned({ id: 1 }), owned({ id: 2, place: 22 }), owned({ id: 3, place: 301 }), owned({ id: 4, template: 9 })].map((one) => [one.id, one]));
  expect(wingsOf(things, craft).map(({ id }) => id)).toEqual([2, 1]);
});
test("each side takes a kind once, the last kind twice, and no property twice", () => {
  const [wing, best] = [owned({ color: 1 }), owned({ color: 4 })];
  const row = (id: number) => craft.feathers[id]!;
  expect([fitsHole(row(1), 3, [1, 0, 0, 0], wing, craft), fitsHole(row(1), 2, [1, 0, 0, 0], wing, craft), fitsHole(row(5), 3, [0, 0, 0, 0], wing, craft)]).toEqual([false, true, false]);
  expect([fitsHole(row(4), 5, [2, 0, 3, 0, 0], best, craft), fitsHole(row(3), 5, [2, 0, 0, 0, 0], best, craft), fitsHole(row(2), 5, [2, 0, 0, 0, 0], best, craft)]).toEqual([false, true, false]);
});
test("lucky feathers stop at the full chance", () => {
  expect([raiseRate(craft.feathers[5]!, 2), raiseRate(craft.feathers[1]!, 9)]).toEqual([{ rate: 65, most: 9 }, { rate: 100, most: 2 }]);
  expect([featherMixRate(craft, [6, 0, 0], 4), featherMixRate(craft, [7, 0, 0], 0)]).toEqual([{ rate: 100, most: 4 }, { rate: 30, most: 7 }]);
  expect([canRaise(owned({ template: 1, count: 5 }), craft), canRaise(owned({ template: 1, count: 4 }), craft), canRaise(owned({ template: 5, count: 9 }), craft), removeCost(craft.feathers[5]!)]).toEqual([true, false, false, 4_500_000]);
});
test("the calls carry their parts in the order of the original", async () => {
  const { calls, wings } = works({
    wingJoin: { f: true }, addWingHole: { f: true }, addWingStar: { upgradeNum: 3, flag: true }, changeWingPrefix: { f: true, n: { type: 18, mainProp1: 11, mainPropNum1: 300, bindMainPropNum1: 9 } }, changeWingBind: { f: true, mainProp1: 11, b11: 7, mainProp2: 1, b12: 8 },
    sureChangeWingPrefix: { f: "sure" }, sureChangeWingBind: { f: "false" }, getFeatherData: { id: 1, t1: 5, t2: 0 }, featherUpdate: { slotId: 4, flag: true, finalNum: 2 }, featherMix: { fid: 8, f: false },
  });
  expect(await wings.join(1, [2, 3], false)).toBe(true);
  expect(await wings.join(1, [2, 3], true)).toBe(false);
  await wings.dig(1, 9);
  expect(await wings.star(1, 9, 5)).toEqual({ won: true, stars: 3 });
  expect(await wings.roll(owned({ stars: 1 }), 9)).toEqual({ all: [[11, 330]], fixed: [[11, 9]] });
  await wings.keep("roll", true);
  expect((await wings.bind(1, 9)).fixed).toEqual([[11, 7], [1, 8]]);
  await wings.keep("bind", false);
  expect(await wings.set(1, new Map([[1, 4]]), [0, 0])).toEqual([5, 0, -1, -1, -1, -1, -1, -1, -1, -1]);
  expect(await wings.raise(4, 6, 2, true)).toBe(2);
  expect(await wings.mix(8, [4, 5], 6, 0)).toBe(false);
  const of = (idx: number) => ({ idx, flag: false });
  expect(calls).toEqual([["wingJoin", 1, { w1: 2, w2: 3 }], ["wingSeniorJoin", 1, { w1: 2, w2: 3 }], ["addWingHole", 1, 9], ["addWingStar", 5, 1, 9, 0], ["changeWingPrefix", { e: 1, i: 9 }], ["sureChangeWingPrefix", 1], ["changeWingBind", 1, 9], ["sureChangeWingBind", -1],
    ["addWingFeather", 1, { 1: of(4) }], ["getFeatherData", 1], ["featherUpdate", 4, 6, 2, false, false], ["featherMix", of(8), { 1: of(4), 2: of(5) }, -1, -1]]);
});
test("an empty answer is a refusal", async () => {
  const { wings } = works({ featherMix: { f: false, fid: -1 } });
  for (const asked of [wings.dig(1, 2), wings.star(1, 2, 5), wings.keep("roll", true), wings.holes(1), wings.raise(1, 2, 0, false), wings.mix(1, [2, 3], 4, 0)]) await expect(asked).rejects.toThrow();
});
