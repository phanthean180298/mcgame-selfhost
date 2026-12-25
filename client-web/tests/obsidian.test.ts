import { expect, test } from "vitest";
import { amountOf, isLit, litIn, obsidianOf, type FigureData } from "../src/game/obsidian.ts";

const figure: FigureData = { corners: [[0, 0, 0, 0], [1, 1, 5, 5], [2, 2, 5, 5]], lines: [[1, 2]], areas: [{ corners: [1, 2, 3], gives: [[1, 300]] }], whole: [] };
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
test("shares of the damage are told in percent", () => {
  expect(amountOf(59, 0.25)).toBe("25%");
  expect(amountOf(1, 180_000)).toBe("180.000");
});
