import { describe, expect, it } from "vitest";
import { freeIn, isWeak, NO_SEAL, openCost, raiseCost, sealsOf, togetherOf, type SealData } from "../src/game/seals.ts";

const data: SealData = { pairs: { "1-2": [13, 5.40001], "1-6": [4, 3960.01] }, props: [], words: [], arrows: [] };
const seal = sealsOf({ 3: { lvl: 2, data: { s1: 64, s2: 0, s3: -1 } } }).get(3)!;
describe("the seals of worn gear", () => {
  it("tells closed, empty and filled holes apart", () => expect(seal.holes.slice(0, 4)).toEqual([64, 0, undefined, undefined]));
  it("starts at level 1", () => expect([sealsOf({ 1: { lvl: 0, data: {} } }).get(1)!.level, NO_SEAL.level]).toEqual([1, 1]));
  it("asks for dust and a diamond by the open holes", () => { expect(openCost(NO_SEAL)).toEqual({ dust: 50, color: 0 }); expect(openCost(seal)).toEqual({ dust: 77, color: 1 }); expect(raiseCost(seal)).toBe(275); });
  it("puts a stone into the chosen hole when that is free", () => { expect(freeIn(seal, 1)).toBe(1); expect(freeIn(seal, 0)).toBe(1); expect(freeIn(NO_SEAL, 0)).toBe(-1); });
  it("counts what two stones add as the original does", () => {
    const [strong, lucky] = [{ prop: 1, amount: 10, color: 4 }, { prop: 6, amount: 5, color: 4 }];
    expect(togetherOf(data, lucky, strong, 5)).toEqual([4, 92.13]);
    expect(togetherOf(data, strong, strong, 5)).toBeUndefined();
    expect([isWeak(strong, strong), isWeak(strong, lucky)]).toEqual([true, false]);
  });
});
