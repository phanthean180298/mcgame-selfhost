import { expect, test } from "vitest";
import { freeInBag, freePlace, hasKind, isPlaceOpen, nextRingPrice, ringsOf, bagOf, stillNeeds, swapped, type SoulData } from "../src/game/petSoul.ts";
import type { Dict } from "../src/game/battle.ts";
import type { Pet } from "../src/game/pets.ts";

const row = (kind: number, level: number) => ({ name: `Hồn ${kind}`, kind, colour: 0, level, need: 100 * level, about: "", icon: "", exp: 0, shards: 0 });
const data: SoulData = { rows: { 1: row(1, 1), 2: row(1, 2), 3: row(2, 1), 10: row(5, 10), 11: row(6, 1) }, ring: "" };
const wire = (sid: number, exp = 0): Dict => ({ sid, soulId: sid, exp, lock: false });
const pet = (level: number, gems: Dict = {}, openNum2 = 0): Pet => ({ id: 9, level, soulInfo: { openNum: 0, openNum2, data: gems } });
const self: Dict = { soulBagData: { open: 3, data: { 1: wire(1, 30), 2: wire(3) } } };

test("the level of a pet opens the first ring, soul experience the second", () => {
  expect([1, 5, 6, 8].map((place) => isPlaceOpen(pet(100), place))).toEqual([true, true, true, false]);
  expect(isPlaceOpen(pet(79), 1)).toBe(false);
  expect([isPlaceOpen(pet(80, {}, 1), 9), isPlaceOpen(pet(80, {}, 1), 10)]).toEqual([true, false]);
  expect([nextRingPrice(pet(80)), nextRingPrice(pet(80, {}, 8))]).toEqual([20000, undefined]);
});
test("a gem needs what is missing, and nothing at its last level", () => {
  expect(stillNeeds({ id: 1, exp: 30, isLocked: false }, data)).toBe(70);
  expect(stillNeeds({ id: 2, exp: 0, isLocked: false }, data)).toBeUndefined();
  expect(stillNeeds({ id: 10, exp: 0, isLocked: false }, data)).toBeUndefined();
});
test("a pet wears one gem of a kind, except on the place that is changed", () => {
  const worn = ringsOf(pet(80, { 1: wire(2) }));
  const gem = { id: 1, exp: 0, isLocked: false };
  expect([hasKind(worn, gem, data), hasKind(worn, gem, data, 1)]).toEqual([true, false]);
});
test("the first free place is found on both sides", () => {
  expect([freePlace(pet(80, { 1: wire(1) })), freePlace(pet(10)), freeInBag(self)]).toEqual([2, 0, 3]);
});
test("gems change sides, also when both places hold one", () => {
  const put = swapped(self, pet(80, { 4: wire(2) }), 1, 4);
  expect(bagOf(put.self).gems.get(1)?.id).toBe(2);
  expect(ringsOf(put.pet as Pet).get(4)).toEqual({ id: 1, exp: 30, isLocked: false });
  const back = swapped(self, pet(80, { 4: wire(2) }), 3, 4);
  expect([ringsOf(back.pet as Pet).size, bagOf(back.self).gems.get(3)?.id]).toEqual([0, 2]);
});
