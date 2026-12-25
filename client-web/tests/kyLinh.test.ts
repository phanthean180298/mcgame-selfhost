import { describe, expect, it } from "vitest";
import { spiritRange } from "../src/game/gearExtras.ts";
import { planOf, recastCost, wouldLose } from "../src/game/kyLinh.ts";
import type { ItemRow } from "../src/ui/data.ts";

const gear = (level: number, type: number): ItemRow => ["", "", "", level, 0, [], 0, type];
describe("the lines of Kỳ Linh", () => {
  it("gives each piece the list of its place", () => {
    expect([100, 205, 401, 402, 300, 303, 305].map((type) => planOf(gear(155, type)))).toEqual([0, 0, 1, 2, 3, 4, 5]);
  });
  it("takes only gear above level 150, and no magic weapons", () => {
    expect([planOf(gear(150, 100)), planOf(gear(155, 900))]).toEqual([undefined, undefined]);
  });
  it("costs five stones more for each lock", () => { expect([recastCost([]), recastCost([true, false, true])]).toEqual([6, 16]); });
  it("warns about a full line that is not locked", () => {
    const lines = [{ prop: 1, value: 3000, most: 3000 }];
    expect([wouldLose(lines, [false]), wouldLose(lines, [true])]).toEqual([true, false]);
  });
  it("writes from a tenth to all", () => { expect([spiritRange({ prop: 1, value: 1, most: 3000 }), spiritRange({ prop: 62, value: 0, most: 0.02 })]).toEqual(["300-3000", "0.2%-2%"]); });
});
