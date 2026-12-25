import { expect, test } from "vitest";
import { bossesIn, chanceOf, handbookOf, waitWords, type Boss } from "../src/game/bosses.ts";

const HOUR = 3_600_000;
const boss = (id: number, level: number, news: Partial<Boss> = {}): Boss => ({ id, name: `Boss ${id}`, level, look: "", hue: 0, times: 2, rest: 0, award: "", ...news });
const high = boss(2262, 95, { times: 0, rest: 8 * HOUR });
const book = handbookOf({ total: 16, t: 100 * HOUR, data: { n: 3, data: { 2204: { d: "11|25|5", n: 1 }, 2205: { d: "11|25|5", n: 2 }, 2262: { t: 95 * HOUR } }, dfd: { 2204: 2204 } } });

test("the handbook tells how many fights are left, and never fewer than none", () => {
  expect(book.left).toBe(13);
  expect([...book.quick]).toEqual([2204]);
  expect(handbookOf({ total: 16, t: 1, data: { n: 20, data: {} } }).left).toBe(0);
  expect(() => handbookOf({})).toThrow();
});
test("a common boss is closed after its fights of the day", () => {
  expect(chanceOf(boss(2204, 5), book, 0)).toEqual({ isOpen: true, times: 1, wait: 0 });
  expect(chanceOf(boss(2205, 10), book, 0).isOpen).toBe(false);
  expect(chanceOf(boss(2206, 15), book, 0).times).toBe(2);
});
test("a high boss rests from its last fight on, also while the window stays open", () => {
  expect(chanceOf(high, book, 0)).toEqual({ isOpen: false, times: 0, wait: 3 * HOUR });
  expect(chanceOf(high, book, 3 * HOUR).isOpen).toBe(true);
  expect(chanceOf({ ...high, id: 2263 }, book, 0).isOpen).toBe(true);
});
test("groups follow the original", () => {
  const all = [boss(1, 5), boss(2, 60), high, boss(4, 160)];
  const ids = (group: number, level: number): readonly number[] => bossesIn(all, group, level).map(({ id }) => id);
  expect(ids(0, 70)).toEqual([2, 2262, 4]);
  expect(ids(1, 70)).toEqual([2262]);
  expect(ids(2, 70)).toEqual([1]);
  expect(ids(8, 70)).toEqual([4]);
});
test("waiting is told in the largest unit", () => {
  expect([waitWords(7.2 * HOUR), waitWords(90_000), waitWords(1500)]).toEqual(["8H", "2m", "2s"]);
});
