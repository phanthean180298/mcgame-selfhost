import { expect, test } from "vitest";
import { afterPick, energyOf, pickCost, reached, refreshCost, withLit } from "../src/game/energy.ts";

const start = energyOf({ award: [90, 90, 140, 140, 195, 195], formula: [null, [3, 4], null, null, null, null], starsNow: [7, 3], starsToPick: [4, 9, 12], pickCount: 1, buyPickCount: 0, refreshCount: 10 });

test("a hidden formula is empty, and the elements at its start count", () => {
  expect([start.formulas[0], start.formulas[1], start.lit]).toEqual([[], [3, 4], [4, 9, 12]]);
  expect([reached([3, 4], [7, 3]), reached([3, 4], [3, 7]), reached([1, 2, 3], [9, 1, 2]), reached([], [1])]).toEqual([1, 0, 2, 0]);
});
test("the first formula of the day gives ten times its points", () => {
  const { energy, won } = afterPick(start, { sid: 4, leftTimes: 0, buyTimes: 0, refreshTimes: 10, newStars: [1, 2, 3], result: { aid: 90, fid: 1, formula: [3, 4], mult: 9, stars: [7] } });
  expect(won).toEqual({ formula: 1, points: 900, isFirst: true });
  expect([energy.gathered, energy.lit, energy.picks]).toEqual([[7], [1, 2, 3], 0]);
  expect([pickCost(energy), pickCost({ ...energy, bought: 3 })]).toEqual([5, 8]);
  expect(afterPick(start, { sid: 4, result: { aid: 90, fid: 1, formula: [3, 4], mult: 1, stars: [7] } }).won?.points).toBe(90);
});
test("the fifth element pushes the first one out", () => {
  expect(afterPick({ ...start, gathered: [1, 2, 3, 4] }, { sid: 5, newStars: [6, 7, 8], leftTimes: 3 }).energy.gathered).toEqual([2, 3, 4, 5]);
  expect([refreshCost(start), refreshCost(withLit(start, 0, [1, 2, 3]))]).toEqual([0, 5]);
});
