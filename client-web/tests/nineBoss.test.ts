import { expect, test } from "vitest";
import { mayFight, nineBossOf } from "../src/game/nineBoss.ts";

test("one floor above the highest one is open, and the prize goes by the best of today", () => {
  const news = nineBossOf({ f: 4, df: [0, 0, "1,3,2", 1] });
  expect(news).toEqual({ top: 4, today: 3, isTaken: false });
  expect([4, 5, 6].map((floor) => mayFight(news, floor))).toEqual([true, true, false]);
  expect(nineBossOf({ f: 9, df: [0, 1, "", 1] })).toEqual({ top: 9, today: 0, isTaken: true });
  expect(mayFight(nineBossOf({ f: 0 }), 1)).toBe(true);
});
