import { describe, expect, it } from "vitest";
import { confOf, floorsAt, isOpen, medalOf, priceOfTry, stepsIn, sumOf, towerOf, type CarvingData } from "../src/game/carving.ts";

const answer = towerOf({ ppvefloor: 20, kp: 70, freeTime: 2, goldClgTime: 1, goldTime: 1, awardTime: 1, gold4awardTimeDaily: 4 }, { p: { s0: { 0: 1103 }, s1: { 0: 2101, 1: 2202 } }, mlv: 0, ppveConfig: { 2: { pid: 9, pos: 2, cmdList: [] } } });
const one = (stat: number) => ({ stat, amounts: [10, 20, 30], costs: [1, 2, 3] });
const data = { parts: Array.from({ length: 8 }, (_, part) => (part === 0 ? [one(1), one(4)] : [one(4), one(1)])) } as unknown as CarvingData;

describe("the carving tower", () => {
  it("reads the steps out of the carvings", () => { expect(answer.steps[0]).toEqual([3, 0, 0, 0, 0, 0]); expect(answer.steps[1]!.slice(0, 2)).toEqual([1, 2]); expect(stepsIn(answer)).toBe(6); });
  it("adds all carvings by stat", () => expect([...sumOf(data, answer)]).toEqual([[1, 50], [4, 10]]));
  it("opens a carving for every 20 floors", () => expect([0, 1, 2].map((at) => isOpen(answer, at))).toEqual([true, true, false]));
  it("asks 10, 20, then 50 for a try", () => expect([0, 1, 2, 7].map((buys) => priceOfTry({ ...answer, buys }))).toEqual([10, 20, 50, 50]));
  it("shows three floors, fewer at the top", () => expect([0, 1, 20, 149, 150].map(floorsAt)).toEqual([[1, 2, 3], [1, 2, 3], [20, 21, 22], [149, 150], [150]]));
  it("changes the medal of the master after 20 and 40 ranks", () => expect([0, 1, 20, 21, 40, 41, 48].map(medalOf)).toEqual([0, 1, 1, 2, 2, 3, 3]));
  it("sends the team with places 1 to 5", () => { expect([...answer.team].map(([place, { pet }]) => [place, pet])).toEqual([[6, 9]]); expect(confOf(answer.team)).toEqual({ 2: { pid: 9, pos: 2, cmdList: [] } }); });
});
