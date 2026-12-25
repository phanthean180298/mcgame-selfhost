import { describe, expect, it } from "vitest";
import { ALCHEMIST, areBeside, CONTEST, falls, filledOf, firstOf, isLined, starsOf, swapped, type Board } from "../src/game/gems.ts";

const { across: ACROSS, rows: ROWS } = CONTEST;
const FIRST = firstOf(CONTEST);

/** No two neighbours are alike. */
const plain: Board = Array.from({ length: ACROSS * ROWS }, (_, at) => ({ kind: (at % ACROSS + 2 * Math.floor(at / ACROSS)) % 5, isBomb: false, isTwice: false }));
const paint = (board: Board, cells: readonly number[], kind: number): Board => board.map((gem, at) => (cells.includes(at) ? { ...gem, kind } : gem));

describe("gems", () => {
  it("knows neighbours, not across the edge", () => {
    expect(areBeside(FIRST, FIRST + 1)).toBe(true);
    expect(areBeside(FIRST, FIRST + ACROSS)).toBe(true);
    expect(areBeside(FIRST + ACROSS - 1, FIRST + ACROSS)).toBe(false);
  });
  it("finds three in a row, not around the edge", () => {
    expect(plain.some((_, at) => at >= FIRST && isLined(plain, at))).toBe(false);
    expect(isLined(paint(plain, [FIRST, FIRST + 1, FIRST + 2], 9), FIRST + 1)).toBe(true);
    expect(isLined(paint(plain, [FIRST + 7, FIRST + 8, FIRST + 9], 9), FIRST + 8)).toBe(false);
  });
  it("counts the lowest hidden row for upright lines only", () => {
    expect(isLined(paint(plain, [FIRST - ACROSS, FIRST, FIRST + ACROSS], 9), FIRST)).toBe(true);
    expect(isLined(paint(plain, [FIRST - 2 * ACROSS, FIRST - ACROSS, FIRST], 9), FIRST)).toBe(false);
  });
  it("knows the smaller board of the alchemist", () => {
    expect(areBeside(41, 42, ALCHEMIST)).toBe(false);
    expect(areBeside(36, 42, ALCHEMIST)).toBe(true);
    expect(falls([66], ALCHEMIST)).toHaveLength(11);
  });
  it("swaps two gems and leaves the board alone", () => {
    const after = swapped(plain, FIRST, FIRST + 1);
    expect([after[FIRST], after[FIRST + 1]]).toEqual([plain[FIRST + 1], plain[FIRST]]);
  });
  it("lets the gems above a gap fall down", () => {
    const last = ACROSS * ROWS - ACROSS;
    const moves = new Map(falls([last, last - ACROSS]));
    expect(moves.size).toBe(ROWS - 2);
    expect(moves.get(last - 2 * ACROSS)).toBe(last);
  });
  it("gives stars at 800, 1100 and 1380 points", () => {
    expect([0, 799, 800, 1100, 1380].map(starsOf)).toEqual([0, 0, 1, 2, 3]);
    expect(filledOf(5000)).toBe(1);
  });
});
