import { expect, test } from "vitest";
import { END, isNear, jump, moved, picked, playsOf, scaleWords, shuffled, SQUARES, thrown } from "../src/game/smallGames.ts";

test("the server says how often one may play and whether a prize waits", () => {
  expect(playsOf({ playTimes: 1, playTotalTimes: 3, winTimes: 1, lostTimes: 0, awardFlag: 0, extend: null }, "TwoSame")).toEqual({ played: 1, total: 3, wins: 1, losses: 0, hasPrize: true });
  expect(playsOf({ playTimes: 1, playTotalTimes: 3, winTimes: 1, lostTimes: 0, awardFlag: 1 }, "TwoSame").hasPrize).toBe(false);
  expect(playsOf({ awardFlag: -1, extend: { myStep: 7, pcStep: 3 } }, "speed")).toMatchObject({ hasPrize: false, race: { mine: 7, theirs: 3 } });
  expect(playsOf({ awardFlag: 1 }, "speed").hasPrize).toBe(true);
});
test("shuffling keeps every card once", () => {
  expect([...shuffled([1, 2, 3, 4, 5])].toSorted()).toEqual([1, 2, 3, 4, 5]);
  expect(new Set(picked([1, 2, 3, 4, 5], 3)).size).toBe(3);
});
test("the scale hides its last figures", () => {
  expect([999, 1234, 2345].map(scaleWords)).toEqual(["999", "123*", "23**"]);
  expect([isNear(2030, 2000), isNear(2031, 2000), isNear(1970, 2000)]).toEqual([true, false, true]);
});
test("a race stays on its squares", () => {
  expect([moved(47, 6), moved(3, -6), moved(3, 4)]).toEqual([END, 1, 7]);
  expect([SQUARES.get(2), SQUARES.get(9), SQUARES.get(40), SQUARES.get(1), SQUARES.size]).toEqual(["exp", "goods", "step", undefined, 21]);
  for (let at = 0; at < 1; at += 0.01) { expect(thrown(3, () => at)).not.toBe(3); expect(Math.abs(jump(() => at))).toBeGreaterThan(0); expect(Math.abs(jump(() => at))).toBeLessThanOrEqual(6); }
});
