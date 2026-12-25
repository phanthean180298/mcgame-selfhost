import { describe, expect, it } from "vitest";
import { beat, MINE, packed, placedTeams, reachesEnd, reap, rollIn, routeOf, rowSpot, type PlazaData, type Row } from "../src/game/plaza.ts";

const [RED, BLUE] = [2092, 2094];
const rowOf = (...kinds: readonly number[]): Row => kinds.map((kind, index) => (kind === 0 ? undefined : { id: index + 1, order: index + 1, kind, isDead: false }));
const data: PlazaData = { points: Array.from({ length: 105 }, (_, index) => [index, 0] as const), kinds: {}, rules: "", picture: "" };

describe("the row of stones", () => {
  it("takes three of a colour that meet over a gap", () => {
    const { row, gone, earned } = reap(rowOf(BLUE, RED, RED, 0, RED, BLUE), 0);
    expect(gone.map(({ id }) => id)).toEqual([2, 3, 5]);
    expect(earned).toBe(3);
    expect(packed(row).map(({ id }) => id)).toEqual([1, 6]);
  });
  it("leaves three that already lay together", () => { expect(reap(rowOf(BLUE, RED, RED, RED, BLUE), 0).gone).toEqual([]); });
  it("does not count the first stone of the row for its colour", () => {
    expect(reap(rowOf(RED, RED, 0, RED, BLUE), 0).gone).toEqual([]);
    expect(reap(rowOf(RED, RED, RED, 0, RED), 0).gone.map(({ id }) => id)).toEqual([2, 3, 5]);
  });
  it("gives more in a longer chain", () => { expect(reap(rowOf(BLUE, RED, RED, 0, RED), 2).earned).toBe(9); });
  it("blows up the mines beside a mine and one stone on each side", () => {
    const { gone, earned } = beat(rowOf(RED, BLUE, MINE, MINE, RED, BLUE), 3);
    expect(gone.map(({ id }) => id)).toEqual([2, 3, 4, 5]);
    expect(earned).toBe(4);
  });
  it("beats one stone only once", () => {
    const { row } = beat(rowOf(RED, BLUE), 1);
    expect(beat(row, 1).earned).toBe(0);
  });
  it("rolls in the last ten waiting stones and leaves gaps for beaten ones", () => {
    const waiting = packed(rowOf(...Array.from({ length: 20 }, () => RED)));
    const row = rollIn({ waiting, row: beat(rowOf(RED, BLUE), 1).row });
    expect(row).toHaveLength(12);
    expect(row[0]?.id).toBe(11);
    expect(row[10]).toBeUndefined();
  });
  it("knows the corners of the way and the end of it", () => {
    expect(routeOf(data, -2, 1).map(([x]) => x)).toEqual([190, 200, 210]);
    expect(routeOf(data, 3, 1).map(([x]) => x)).toEqual([220, 210]);
    expect(rowSpot(data, 86, 87)).toEqual([1040, 0]);
    expect(reachesEnd(rowOf(...Array.from({ length: 84 }, () => RED)))).toBe(false);
    expect(reachesEnd(rowOf(...Array.from({ length: 85 }, () => RED)))).toBe(true);
  });
  it("gives teams with the same points the same rank", () => { expect(placedTeams([{ score: 5, leaderId: 1, members: [{ cid: 1, name: "A" }] }, { score: 5 }, { score: 2 }]).map(({ rank, leader }) => [rank, leader])).toEqual([[1, "A"], [1, ""], [3, ""]]); });
});
