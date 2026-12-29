import { describe, expect, it } from "vitest";
import { canSlide, COLUMN, cubeOf, CROWN, horseOf, pairsOf, passing, pipesOf, ROW, stonesOf, weightWords } from "../src/game/fair.ts";

describe("fair", () => {
  it("reads the cards", () => expect(pairsOf({ flag: true, times: 9, score: 0, data: [{ n: 3, f: 1 }, { n: 2, f: 0 }] })).toEqual({ isOpen: true, left: 9, score: 0, cards: [{ kind: 3, isShown: true }, { kind: 2, isShown: false }] }));
  it("slides only beside the crown", () => {
    const tiles = [0, 1, 2, 3, CROWN, 4, 5, 6, 7];
    expect(tiles.flatMap((_, place) => (canSlide(tiles, place) ? [place] : []))).toEqual([1, 3, 5, 7]);
    expect(canSlide([0, 1, CROWN, 2, 3, 4, 5, 6, 7], 3)).toBe(false);
  });
  it("hides the last figures of a heavy scale", () => {
    const at = (weight: number, openFlag = false, state = 1): string => weightWords(stonesOf({ steelyardArr: [], steelyardWeight: weight, openFlag, state }));
    expect([at(75), at(1999), at(2004), at(2512), at(2512, true), at(2512, false, 0), at(75, true)]).toEqual(["0075", "1999", "200*", "25**", "2512", "2512", "75"]);
  });
  it("knows which cells pass through the middle of the cube", () => {
    const face = (from: number): number[][] => [0, 3, 6].map((row) => [from + row, from + row + 1, from + row + 2]);
    const cube = cubeOf({ state: 1, middle: face(0), left: face(10), right: face(20), top: face(30), bottom: face(40) });
    expect(passing(cube, ROW, 1)).toEqual([15, 3, 4, 5, 23]);
    expect(passing(cube, COLUMN, 2)).toEqual([38, 2, 5, 8, 42]);
  });
  it("reads pipes and the horse", () => {
    expect(pipesOf({ flag: true, data: { queue: [4], score: 0, data: [{ type: -1, covered: false }] } })).toEqual({ isOpen: true, next: 4, score: 0, cells: [{ kind: -1, isWet: false }] });
    const horse = horseOf({ flag: true, data: { type: 2, index: 7, line: 3, speed: 2, step: 1, state: 2, score: 90, eats: { 1: { 5: true } } } });
    expect([horse.isOver, horse.isPaid, horse.eaten[0]!.has(5), horse.eaten[1]!.size]).toEqual([true, false, true, 0]);
  });
});
