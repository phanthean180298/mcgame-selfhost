import { expect, test } from "vitest";
import { bookOf, givenBy, nextCost, setInBag, totalOf, type Page } from "../src/game/imprint.ts";
import type { Owned } from "../src/game/items.ts";

const steps = Array.from({ length: 10 }, (_, index) => [index * 10, [`1:${150 * (index + 1)}|6:120|`, "1:7"]] as const);
const pages: readonly Page[] = [{ id: 1, name: "Trang 1", set: [2352, 2326, 1964], steps }, { id: 2, name: "Trang 2", set: [1, 2, 3], steps }];
const thing = (id: number, template: number, place: number, equipment = true): [number, Owned] => [id, { id, equipment, template, place, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [] }];

test("the book tells the level of each open page and how often each pack can still be bought", () => {
  const book = bookOf({ tc: { 1: 3, 2: 0 }, lt: 3, lt2: 2, lt3: -1, lt4: 0 });
  expect([...book.levels]).toEqual([[1, 3]]);
  expect(book.left).toEqual([3, 2, 0, 0]);
});
test("a page gives the numbers of its level to the own class, and a stray bar at the end gives nothing", () => {
  expect([...givenBy(pages[0]!, 2, 1)]).toEqual([[1, 300], [6, 120]]);
  expect([...givenBy(pages[0]!, 2, 2)]).toEqual([[1, 7]]);
  expect(givenBy(pages[0]!, 0, 1).size).toBe(0);
});
test("the sum counts open pages only", () => {
  expect([...totalOf(pages, { levels: new Map([[1, 1], [2, 2]]), left: [] }, 1)]).toEqual([[1, 450], [6, 240]]);
  expect(totalOf(pages, { levels: new Map(), left: [] }, 1).size).toBe(0);
});
test("the next level costs what stands with it, and the highest has none", () => {
  expect(nextCost(pages[0]!, 1)).toBe(10);
  expect(nextCost(pages[0]!, 10)).toBeUndefined();
});
test("the set must lie in the bag: worn pieces and items with the same number do not count", () => {
  const things = new Map([thing(1, 2352, 2101), thing(2, 2326, 5), thing(3, 1964, 2102, false)]);
  expect(setInBag(pages[0]!, things)).toEqual([true, false, false]);
});
