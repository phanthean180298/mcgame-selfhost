import { expect, test } from "vitest";
import type { Dict } from "../src/game/battle.ts";
import type { Owned } from "../src/game/items.ts";
import { bestFill, canGrow, canMix, diamondFor, gearOf, mixRate, readyOf, soulProblem, soulStoneFor, starRate, takingCost, Workshop, type Craft, type Recipe } from "../src/game/workshop.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: false, template: 7, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [], ...news });
const all = (...list: readonly Owned[]) => new Map(list.map((one) => [one.id, one]));
const craft: Craft = { recipes: [], gems: { 9: [14, 2], 60: [0, 1125] }, gear: { 8: [10, 1], 30: [4, 0] }, pet: {}, magic: {}, charges: {}, wings: {}, feathers: {}, formulas: {}, life: { cook: [], medicine: [] }, refits: {}, sublime: { gear: [], pet: [] }, guides: { level: "", quality: "", name: "", element: "", bind: "", apart: "", sublime: "", sublimeElement: "", petSublime: "", petElement: "", petReset: "", wingJoin: "", wingRoll: "", wingBind: "", wingHole: "", wingStar: "", featherUp: "", featherSet: "", featherMix: "", magicLevel: "", magicApart: "", magicRepair: "", magicRefine: "", magicSkill: "", magicMove: "", magicReset: "", magicRank: "", star: "", gem: "", mix: "", grow: "", hole: "", soul: "", petStar: "", petLevel: "", petColor: "", petBind: "" } };
const recipe = (level: number): Recipe => [8, "Viên Thuẫn", 200, level, [1], [[7, 2], [27, 1], [25, 1]]];

test("only gear that is worn or in the bag comes to the workshop, worn first", () => {
  const things = all(owned({ id: 1, equipment: true, template: 8 }), owned({ id: 2, equipment: true, template: 30, place: 3 }), owned({ id: 3, equipment: true, template: 8, place: 301 }), owned({ id: 4, equipment: true, template: 99 }));
  expect(gearOf(things, craft).map(({ id }) => id)).toEqual([2, 1]);
});
test("the chances are those of the server", () => {
  expect([starRate(0, 5, false), starRate(3, 5, false), starRate(9, 5, false), starRate(9, 3, false), starRate(9, 5, true), starRate(10, 5, false)]).toEqual([100, 80, 30, 18, 45, 0]);
  expect([mixRate(0, 5), mixRate(3, 2), mixRate(4, 5), mixRate(4, 5, 3), mixRate(4, 5, 9), mixRate(3, 2, 9)]).toEqual([100, 40, 30, 30, 36, 40]);
  expect([0, 1, 2, 9].map(diamondFor)).toEqual([1, 1, 2, 5]);
  expect([60, 61, 100, 101].map(soulStoneFor)).toEqual([1659, 1660, 1661, 1662]);
});
test("the best materials and gems cannot grow", () => {
  expect([canMix(owned({ color: 4 })), canMix(owned({ color: 5 })), canMix(owned({ template: 5 }))]).toEqual([true, false, false]);
  expect([canGrow(owned({ template: 9 }), craft), canGrow(owned({ template: 60 }), craft)]).toEqual([true, false]);
});
test("a soul changes on bound gear from the best purple on", () => {
  const gear = owned({ equipment: true, template: 8, color: 3, prefix: 5, bound: true });
  expect(soulProblem(gear, craft)).toBeUndefined();
  expect(soulProblem({ ...gear, prefix: 4 }, craft)).toBeDefined();
  expect(soulProblem({ ...gear, bound: false }, craft)).toBeDefined();
  expect(soulProblem({ ...gear, template: 30 }, craft)).toBeDefined();
  expect(soulProblem({ ...gear, template: 30, soul: [1, 5] }, craft)).toBeUndefined();
});
test("filling spends nothing better than the weakest material allows, and no level 6 on low gear", () => {
  const things = all(owned({ id: 1, color: 5, count: 9 }), owned({ id: 2, color: 2, count: 2 }), owned({ id: 3, color: 4, count: 1 }), owned({ id: 4, template: 27, color: 2 }), owned({ id: 5, template: 25, color: 3 }), owned({ id: 6, template: 25, color: 1 }));
  expect(bestFill(recipe(70), things).map((one) => one?.id)).toEqual([2, 4, 5]);
  const top = all(owned({ id: 1, color: 5, count: 9 }), owned({ id: 4, template: 27, color: 5 }), owned({ id: 5, template: 25, color: 5 }));
  expect(bestFill(recipe(60), top)).toEqual([undefined, undefined, undefined]);
  expect(bestFill(recipe(61), top).map((one) => one?.id)).toEqual([1, 4, 5]);
});
test("what lies ready by itself is the lowest level that will do, and of that the locked pile", () => {
  const things = all(owned({ id: 1, template: 16, color: 4 }), owned({ id: 2, template: 16, color: 1 }), owned({ id: 3, template: 16, color: 1, bound: true }), owned({ id: 4, template: 16, color: 0 }), owned({ id: 5, template: 16, color: 1, bound: true, place: 9000 }));
  const fits = (level: number) => (one: Owned): boolean => one.template === 16 && one.color >= level;
  expect([0, 1, 2, 5].map((level) => readyOf(things, fits(level))?.id)).toEqual([4, 3, 1, undefined]);
});

const session = (answers: Readonly<Record<string, Dict>>) => {
  const calls: unknown[][] = [];
  return { calls, ask: (call: string, ...args: readonly unknown[]) => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? {}); } };
};
test("the calls carry their parts in the order of the original", async () => {
  const line = session({ starOne: { flag: true, starNum: 4 }, starAll: { flag: false, starNum: 0 }, holeDig: { flag: true }, newMake: { flag: true }, changeSoul: { f: true, type: "1", apro: 3, apropnum: 7, ap: 1, apn: 5 } });
  const work = new Workshop(line);
  expect(await work.star(10, 20, 5)).toEqual({ won: true, stars: 4 });
  expect(await work.star(10, 20, 3, 6)).toEqual({ won: false, stars: 0 });
  await work.dig(10, 30);
  await work.make(8, [owned({ id: 5 }), undefined, owned({ id: 6 })]);
  expect(await work.soul(10, 40, false)).toMatchObject({ kept: false, kind: 3, amount: 7 });
  expect(line.calls).toEqual([["starOne", 5, 10, 20], ["starAll", 3, 10, 6, 20], ["holeDig", 30, 10], ["newMake", { 1: { tempBagFlag: false, idx: 5 }, 3: { tempBagFlag: false, idx: 6 } }, 8], ["changeSoul", 10, 40, 1]]);
});
test("an answer without a result is a refusal", async () => {
  const work = new Workshop(session({ holeDig: { flag: false }, materialMixOne: { flag: false }, jewelUpdateOne: { flag: false, num: 3, finalNum: 0 }, getJewelData: { t1: 0 } }));
  await expect(work.star(1, 2, 5)).rejects.toThrow();
  await expect(work.dig(1, 2)).rejects.toThrow();
  await expect(work.mix("material", false, 1, 5)).rejects.toThrow();
  expect(await work.mix("gem", false, 1, 5)).toEqual({ won: false, made: 0 });
  await expect(work.setGems(1, new Map([[1, 9]]), [0, ...Array.from({ length: 9 }, () => -1)])).rejects.toThrow();
});
test("all gems come out with one call, for a fifth of the price of each", async () => {
  expect(takingCost([60, 60, 9], craft)).toBe(450);
  const line = session({ jewelDelAll: { flag: true, num: 2 }, getJewelData: { t1: 0, t2: 0 } });
  expect((await new Workshop(line).takeAllGems(10)).slice(0, 3)).toEqual([0, 0, -1]);
  expect(line.calls).toEqual([["jewelDelAll", 10], ["getJewelData", 10]]);
});
test("when not all gems can come out the player is told why", async () => {
  await expect(new Workshop(session({ jewelDelAll: { flag: false, refused: "gold" } })).takeAllGems(1)).rejects.toThrow("Không đủ tiền");
  await expect(new Workshop(session({ jewelDelAll: { flag: false, refused: "bag" } })).takeAllGems(1)).rejects.toThrow("Túi không đủ chỗ");
});
