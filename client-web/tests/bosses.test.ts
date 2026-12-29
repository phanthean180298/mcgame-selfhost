import { expect, test } from "vitest";
import { bossesIn, handbookOf, timesOf, type Boss } from "../src/game/bosses.ts";

const boss = (id: number, level: number, news: Partial<Boss> = {}): Boss => ({ id, name: `Boss ${id}`, level, look: "", hue: 0, strong: false, award: "", ...news });
const high = boss(2262, 95, { strong: true });
const book = handbookOf({ total: 32, each: 4, t: 1, data: { n: 5, data: { 2204: { d: "11|25|5", n: 1 }, 2205: { d: "11|25|5", n: 4 }, 2262: { t: 1 } }, dfd: { 2204: 2204 } } });

test("the handbook tells how many fights are left, and never fewer than none", () => {
  expect(book.left).toBe(27);
  expect([...book.quick]).toEqual([2204]);
  expect(handbookOf({ total: 16, t: 1, data: { n: 20, data: {} } }).left).toBe(0);
  expect(() => handbookOf({})).toThrow();
});
test("every boss, a high one too, has the same number of fights a day", () => {
  expect([2204, 2205, 2206].map((id) => timesOf(boss(id, 5), book))).toEqual([3, 0, 4]);
  expect(timesOf(high, book)).toBe(4);
});
test("no boss shows more fights than are left of the day", () => {
  expect(timesOf(boss(2206, 5), { ...book, left: 2 })).toBe(2);
  expect(timesOf(boss(2206, 5), { ...book, left: 0 })).toBe(0);
});
test("groups follow the original", () => {
  const all = [boss(1, 5), boss(2, 60), high, boss(4, 160)];
  const ids = (group: number, level: number): readonly number[] => bossesIn(all, group, level).map(({ id }) => id);
  expect(ids(0, 70)).toEqual([2, 2262, 4]);
  expect(ids(1, 70)).toEqual([2262]);
  expect(ids(2, 70)).toEqual([1]);
  expect(ids(8, 70)).toEqual([4]);
});
