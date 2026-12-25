import { expect, test } from "vitest";
import type { Owned } from "../src/game/items.ts";
import { gainedPets, gainedThings, isIdentified, isTreasureMap, readyKind, readyMaps } from "../src/game/treasure.ts";

const thing = (id: number, template: number, count = 1, more: Partial<Owned> = {}): Owned =>
  ({ id, equipment: false, template, place: 2100 + id, count, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [], ...more });
const all = (...list: readonly Owned[]): ReadonlyMap<number, Owned> => new Map(list.map((one) => [one.id, one]));

test("the four maps are known, equipment with the same number is not", () => {
  expect([41, 42, 3388, 3389, 313].map((template) => isTreasureMap(thing(1, template)))).toEqual([true, true, true, true, false]);
  expect(isTreasureMap(thing(1, 41, 1, { equipment: true }))).toBe(false);
  expect([thing(1, 41), thing(1, 42), thing(1, 3389)].map(readyKind)).toEqual([3388, 3389, 3389]);
  expect(isIdentified(thing(1, 41))).toBe(false);
  expect(readyMaps(all(thing(1, 3388), thing(2, 41), thing(3, 3388)), 3388)).toHaveLength(2);
});
test("what came out is told, piles count together and the used map is left out", () => {
  const before = all(thing(1, 3388), thing(2, 16, 5, { color: 1 }));
  const after = all(thing(2, 16, 7, { color: 1 }), thing(3, 16, 1, { color: 2 }), thing(4, 521, 1, { equipment: true }));
  expect(gainedThings(before, after).map(({ template, color, count }) => [template, color, count])).toEqual([[16, 1, 2], [16, 2, 1], [521, 0, 1]]);
  expect(gainedThings(before, before)).toEqual([]);
});
test("a new pet is found", () => {
  const old = { id: 5 };
  expect(gainedPets(new Map([[5, old]]), new Map([[5, old], [6, { id: 6 }]]))).toEqual([{ id: 6 }]);
});
