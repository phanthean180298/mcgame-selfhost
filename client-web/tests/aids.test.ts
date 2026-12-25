import { expect, test } from "vitest";
import { drinkerOf, drinkersOf, medicines, reserves, type Potions } from "../src/game/aids.ts";
import type { Standing } from "../src/game/battle.ts";
import type { Owned } from "../src/game/items.ts";
import { whyNotFight, type Pet } from "../src/game/pets.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: false, template: 1, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [], ...news });
const all = (...list: readonly Owned[]) => new Map(list.map((one) => [one.id, one]));
const POTIONS: Potions = { 1: [300, 0, false], 158: [0, 300, false], 2425: [75, 0, true] };

test("medicine comes from the bag alone, one small pile of each kind, life before mana", () => {
  const things = all(owned({ id: 1, count: 9 }), owned({ id: 2, count: 3, place: 2102 }), owned({ id: 3, template: 158, place: 2103 }), owned({ id: 4, template: 2425, place: 2104 }),
    owned({ id: 5, template: 2425, place: 301 }), owned({ id: 6, template: 77, place: 2105 }), owned({ id: 7, equipment: true, place: 2106 }));
  expect(medicines(things, POTIONS, 60).map(({ thing, life, mana }) => [thing.id, life, mana])).toEqual([[4, 4500, 0], [2, 300, 0], [3, 0, 300]]);
});
test("a resting pet with life left can step in, within the level rules", () => {
  const pet = (id: number, news: Pet = {}): readonly [number, Pet] => [id, { id, state: 3, life: 50, level: 10, ...news }];
  expect(reserves(new Map([pet(1), pet(2, { state: 1 }), pet(3, { life: 0 })])).map(({ id }) => id)).toEqual([1]);
  expect(whyNotFight(pet(1, { level: 16 })[1], 10)).toContain("5 cấp");
  expect(whyNotFight(pet(1, { creatureData: { useLv: 30 } })[1], 10)).toContain("30");
  expect(whyNotFight(pet(1, { level: 15 })[1], 10)).toBe("");
});
test("special items know whom they work on", () => {
  const one = (place: number, kind: "hero" | "pet", alive: boolean) => ({ alive, about: { place, kind } }) as unknown as Standing;
  const field = [one(12, "hero", true), one(17, "pet", true), one(13, "hero", false), one(2, "hero", true)];
  expect(drinkersOf(drinkerOf(1037), field, false)).toEqual([13]);
  expect(drinkersOf(drinkerOf(2427), field, false)).toEqual([12]);
  expect(drinkersOf(drinkerOf(1), field, false)).toEqual([12, 17]);
  expect(medicines(all(owned({ template: 1037 })), {}, 1)).toHaveLength(1);
});
