import { expect, test } from "vitest";
import { beforeOf, canSkip, runOf } from "../src/game/maze.ts";

test("reads the chest of the day", () => {
  expect(beforeOf({ preData: { cost: 5, enterNumRemain: 1, refreshNumFree: 3, level: 2 } })).toEqual({ cost: 5, entries: 1, free: 3, chest: 2 });
  expect(beforeOf(null)).toBeUndefined();
});
test("reads the way through the maze from its numbered keys", () => {
  const run = runOf({ actNum: 24, skipNum: 3, recoverNum: 2, currentIndex: 1, mazeBuff: { 0: 2688 }, 0: true, 1: true });
  expect([run?.actions, run?.cell, [...run!.seen], run?.blessings]).toEqual([24, 1, [0, 1], [2688]]);
  expect(runOf({ answer: 1 })).toBeUndefined();
});
test("good things cannot be passed by", () => { expect([5, 6, 7, 10, 14].map(canSkip)).toEqual([false, true, false, true, true]); });
