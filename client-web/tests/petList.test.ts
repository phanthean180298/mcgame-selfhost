/** The list of the pet window: kinds, order and colours as in the original. */
import { expect, test } from "vitest";
import { growthRank, listedPets, shownRank } from "../src/game/pets.ts";

const pet = (id: number, tid: number, growRate: number, classId: number) => ({ id, tid, growRate, creatureData: { classId } });
const ALL = [pet(1, 10, 1.2, 3), pet(2, 30, 0.8, 1), pet(3, 10, 1.9, 3)];
const ids = (kind: number, byGrowth: boolean) => listedPets(ALL, kind, byGrowth).map(({ id }) => id);

test("sorts by template first, by growth first when asked", () => {
  expect(ids(0, false)).toEqual([2, 3, 1]);
  expect(ids(0, true)).toEqual([3, 1, 2]);
});
test("shows one kind only", () => {
  expect(ids(3, false)).toEqual([3, 1]);
  expect(ids(6, false)).toEqual([]);
});
test("ranks a growth like the original", () => {
  expect([0.8, 1.1, 1.2, 1.6, 2, 2.4, 9].map(growthRank)).toEqual([0, 0, 1, 2, 3, 4, 4]);
});
test("keeps the fraction of the growth for the colour of the name", () => {
  expect([1, 1.2, 1.5, 1.8, 2, 2.3].map((growRate) => shownRank(pet(1, 10, growRate, 1)))).toEqual([0, 1, 2, 3, 3, 4]);
});
