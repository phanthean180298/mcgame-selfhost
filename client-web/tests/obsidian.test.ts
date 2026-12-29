import { expect, test } from "vitest";
import { amountOf, isLit, litIn, lookOf, obsidianOf, stageOf } from "../src/game/obsidian.ts";

const figure = { corners: [[0, 0, 0, 0], [1, 1, 5, 5], [2, 2, 5, 5]] } as const;
test("the first corner of the open figure is always lit", () => {
  const now = obsidianOf({ data: { lastActFigure: 2, actPoint: [2], Buff: { 1: 300 } } });
  expect(now.figure).toBe(1);
  expect(isLit([1, 2], litIn(1, now, figure))).toBe(true);
  expect(isLit([1, 2, 3], litIn(1, now, figure))).toBe(false);
});
test("earlier figures are whole and later ones dark", () => {
  const now = obsidianOf({ data: { lastActFigure: 2 } });
  expect(litIn(0, now, figure).size).toBe(3);
  expect(litIn(2, now, figure).size).toBe(0);
});
test("the ten figures are lit a second time", () => {
  expect([stageOf(9), stageOf(10), stageOf(20)]).toEqual([1, 2, 2]);
  expect([lookOf(0, 10), lookOf(1, 11), lookOf(0, 11), lookOf(5, 11)]).toEqual(["open", "open", "done", "shut"]);
  expect(lookOf(9, 20)).toBe("done");
});
test("the server tells what the triangles of the second stage give", () => {
  const now = obsidianOf({ TRIANGLE_FIGURE: { 1: { 1: { attribute: { 1: 300 } } }, 11: { 2: { attribute: { 1: 600 } } } }, data: { lastActFigure: 11 } });
  expect(now.second).toEqual({ "0/1": [[1, 600]] });
});
test("shares of the damage are told in percent", () => {
  expect(amountOf(59, 0.25)).toBe("25%");
  expect(amountOf(1, 180_000)).toBe("180.000");
});
