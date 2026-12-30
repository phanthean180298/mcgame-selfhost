import { expect, test } from "vitest";
import { busyLevel, clockWords, DUNGEONS, sweepsOf } from "../src/game/sweeps.ts";

test("one dungeon runs, others wait or are done, and the end is told by the clock here", () => {
  const news = sweepsOf({ todayNum: 2, useNum: 1, ct: 61_000, data: { data: { id: 5, st: 1000 }, queue: { 1: 1 }, finish: { 9: 8 } } }, 500_000);
  expect([news.free, news.states.get(5), news.states.get(1), news.states.get(9)]).toEqual([1, "runs", "waits", "done"]);
  expect(news.ends).toBe(500_000 + 7 * 180_000 - 60_000);
  expect(DUNGEONS.map((one) => busyLevel(one, news))).toEqual([0, undefined, undefined, 1, 2, undefined, undefined, undefined]);
});
test("an empty answer is an empty list", () => {
  expect(sweepsOf({ todayNum: 1, useNum: 1, ct: 5, data: { queue: {}, finish: {} } }, 0)).toEqual({ free: 0, states: new Map(), ends: 0, runs: new Map(), most: 3 });
});
test("time is written as in the original", () => { expect([1_260_000, 3_661_000, -5].map(clockWords)).toEqual(["21:00", "1:01:01", "00:00"]); });
