import { describe, expect, it } from "vitest";
import { explorerOf, isLit, isWhole } from "../src/game/explorer.ts";
import { amountOf, shownOf, spiritsOf } from "../src/game/warSpirits.ts";

describe("the medals of the explorer", () => {
  it("reads the answer of the server", () => {
    expect(explorerOf([12, { 1: 1200.5 }, 30, 7])).toEqual({ level: 12, gains: { 1: 1200.5 }, points: 30, progress: 7 });
    expect(explorerOf([0, {}, 0, 0])).toEqual({ level: 0, gains: {}, points: 0, progress: 0 });
  });
  it("lights a medal at its first step and gives its prize at the tenth", () => {
    expect([isLit(10, 1), isLit(11, 1), isWhole(19, 1), isWhole(20, 1)]).toEqual([false, true, false, true]);
  });
});

describe("the spirits of war", () => {
  it("reads the step of each spirit and of its emblem", () => {
    const { levels } = spiritsOf({ wObj: { 1: 1110, 2: 1200 }, bObj: { 1: 2103 } });
    expect([levels[0]![0], levels[0]![1], levels[1]![0]]).toEqual([10, 0, 3]);
  });
  it("shows attack and defence once", () => {
    expect(shownOf([[4, 1], [5, 1], [6, 2], [7, 2], [13, 3]]).map(([prop]) => prop)).toEqual([4, 6, 13]);
  });
  it("writes each stat as the original does", () => {
    expect([amountOf(1, 5000), amountOf(13, 2500), amountOf(62, 150)]).toEqual(["5.000", "0,25", "1,5%"]);
  });
});
