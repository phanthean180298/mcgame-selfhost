import { expect, test } from "vitest";
import { thingsOf } from "../src/game/items.ts";
import { stonesFor, worn } from "../src/game/repair.ts";

const stone = (id: number, stackNum: number, binded: number, sid = 2101 + id): Record<string, number> => ({ id, tid: 2330, sid, type: 29, stackNum, binded });

test("the bound stones are used up first, and no more piles than needed", () => {
  const things = thingsOf([stone(1, 5, 0), stone(2, 2, 1), stone(3, 9, 0)]);
  expect(stonesFor(things, 1)).toEqual([2]);
  expect(stonesFor(things, 4)).toEqual([2, 1]);
});
test("too few stones in the bag repair nothing", () => {
  expect(stonesFor(thingsOf([stone(1, 2, 0)]), 3)).toBeUndefined();
  expect(stonesFor(thingsOf([stone(1, 9, 0, 310)]), 3)).toBeUndefined();
});
test("a weapon tells how much strength it lost", () => {
  const [weapon] = thingsOf([{ id: 7, tid: 1, sid: 15, type: 28, endureLeft: 700, endureMax: 1000 }]).values();
  expect(worn({ ...weapon!, endure: [700, 1000] })).toBe(300);
  expect(worn({ ...weapon!, endure: [1000, 1000] })).toBe(0);
});
