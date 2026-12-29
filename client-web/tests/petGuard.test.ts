import { expect, test } from "vitest";
import { gainsOf, guardOf, guardsFor, priceOf, type GuardData } from "../src/game/petGuard.ts";
import type { Pet } from "../src/game/pets.ts";

const pet = (id: number, news: Pet = {}): Pet => ({ id, tid: 565, growRate: 2.5, creatureData: { classIds: "10", useLv: 50 }, ...news });
const data: GuardData = { rows: { "2-30": [0, 0, [[1, 426850000], [11, 64000000]]], "1-1": [120, 120, [[6, 0], [59, 600]]] }, pictures: [], guides: [] };
const petData = Object.fromEntries([[0, 1], [2, 2], ...[21, 22, 23, 24, 25].map((place, index) => [place, 3 + index])]) as Record<string, number>;

test("a full board gives the highest HP the original names", () => {
  const pets = new Map([1, 2, 3, 4, 5, 6, 7].map((id) => [id, pet(id)] as const));
  const guard = guardOf({ lvData: { 0: 5, 2: 30 }, petData });
  expect(gainsOf(0, guard, pets, data).find(({ name }) => name === "HP")?.amount).toBe("84036.0938");
  expect(gainsOf(2, guard, pets, data)[0]).toEqual({ name: "HP", amount: "64027.5000", most: "84036.0938" });
  expect(gainsOf(1, guard, pets, data)[1]).toEqual({ name: "Giảm STVL Cuối", amount: "6.0000%", most: "11.8125%" });
});
test("a pet stands once, and three guards of a kind are the most", () => {
  const all = [1, 2, 3, 4, 5].map((id) => pet(id));
  const other = pet(6, { tid: 9 });
  const guard = guardOf({ petData: { 21: 1, 22: 2, 23: 3 } });
  expect(guardsFor(24, guard, [...all, other]).map(({ id }) => id)).toEqual([6]);
  expect(guardsFor(11, guard, [...all, other]).map(({ id }) => id)).toEqual([4, 5, 6]);
  expect(guardsFor(1, guard, [pet(8, { creatureData: { classIds: "3", useLv: 80 } }), pet(9, { creatureData: { classIds: "10", useLv: 30 } })])).toEqual([]);
});
test("the last level has no price", () => {
  expect([priceOf(0, 4, data), priceOf(0, 5, data), priceOf(1, 1, data), priceOf(2, 30, data)]).toEqual([{ tokens: 380, gold: 38000 }, undefined, { tokens: 120, gold: 120 }, undefined]);
});
