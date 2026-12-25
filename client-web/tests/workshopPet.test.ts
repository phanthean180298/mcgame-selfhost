import { expect, test } from "vitest";
import type { Dict } from "../src/game/battle.ts";
import type { Owned } from "../src/game/items.ts";
import { Workshop, type Craft } from "../src/game/workshop.ts";
import { petGearOf, petPrice, PetWorkshop } from "../src/game/workshopPet.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: true, template: 1, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: true, bonuses: [], ...news });
const craft = { pet: { 1: [40, 2, 0], 2: [80, 0, 0], 3: [40, 4, 1], 4: [80, 0, 1], 5: [40, 6, 2], 6: [80, 0, 2] } } as unknown as Craft;
const works = (answers: Readonly<Record<string, Dict>>) => {
  const calls: unknown[][] = [];
  const pets = new PetWorkshop(new Workshop({ ask: (call, ...args) => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? {}); } }));
  return { calls, pets };
};

test("the prices are those of the server, and treasures cost more", () => {
  expect([1, 3, 5].map((template) => petPrice("level", owned({ template }), craft))).toEqual([5, 8, 10].map((count) => ({ item: 2333, count, silver: 64_000, rate: 100 })));
  expect([1, 3, 5].map((template) => petPrice("color", owned({ template, color: 3 }), craft))).toEqual([8, 16, 32].map((count) => ({ item: 2335, count, silver: 16_000, rate: 20 })));
  expect(petPrice("bind", owned({ template: 6 }), craft)).toEqual({ item: 2809, count: 8, silver: 30_000, rate: 100 });
  expect(petPrice("reroll", owned({ template: 3, color: 4 }), craft)).toEqual({ item: 3491, count: 8, silver: 30_000, rate: 100 });
});
test("what cannot be done says why", () => {
  expect(typeof petPrice("level", owned({ template: 2 }), craft)).toBe("string");
  expect(typeof petPrice("color", owned({ color: 4 }), craft)).toBe("string");
  expect(typeof petPrice("reroll", owned({ color: 2 }), craft)).toBe("string");
  expect(typeof petPrice("level", owned({ bound: false }), craft)).toBe("string");
});
test("gear that a pet wears only comes for stars", () => {
  const things = new Map([owned({ id: 1 }), owned({ id: 2, place: 1001 }), owned({ id: 3, place: 301 })].map((one) => [one.id, one]));
  expect([petGearOf(things, craft, true), petGearOf(things, craft, false)].map((all) => all.map(({ id }) => id))).toEqual([[2, 1], [1]]);
});
test("new numbers are shown first and kept only on a yes", async () => {
  const { calls, pets } = works({ petEquModBind: { f: true, b1: 3, b11: 9, b2: 4, b12: 1, mainProp1: 20, mainProp2: 22 }, surepetEquModBind: { f: "sure" }, petEquModPre: { f: true, oldIns: { mainProp1: 6, mainPropNum1: 10 }, newIns: { mainProp1: 6, mainPropNum1: 12 } }, surePetEquModPre: { f: "false" } });
  expect(await pets.roll("bind", 1, 7)).toEqual({ before: [[20, 3], [22, 4]], after: [[20, 9], [22, 1]] });
  await pets.keep("bind", true);
  expect(await pets.roll("reroll", 1, 8)).toEqual({ before: [[6, 10]], after: [[6, 12]] });
  await pets.keep("reroll", false);
  expect(calls).toEqual([["petEquModBind", 1, 7], ["surepetEquModBind", 1], ["petEquModPre", 1, 8], ["surePetEquModPre", -1]]);
});
test("a failed colour is an answer, a refusal is an error with the words of the server", async () => {
  expect(await works({ petEquModColor: { flag: false, num: 2 } }).pets.color(1, 2)).toBe(false);
  await expect(works({ petEquModColor: { flag: false, num: 0, msg: "Thiếu" } }).pets.color(1, 2)).rejects.toThrow("Thiếu");
  await expect(works({ petEquLevelUp: { flag: false } }).pets.level(1, 2)).rejects.toThrow();
});
