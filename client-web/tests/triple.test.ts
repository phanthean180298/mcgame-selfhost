import { describe, expect, it } from "vitest";
import { aimOf, besides, changeOf, doorOf, fieldOf, turnOf, type TripleData } from "../src/game/triple.ts";

const inside = Array.from({ length: 6 }, (_, row) => Array.from({ length: 6 }, (_, column) => [row * 10, column * 10] as const));
const deep = (sign: number) => Array.from({ length: 3 }, (_, depth) => Array.from({ length: 6 }, (_, column) => [sign * (depth + 1) * 10, column * 10] as const));
const wide = (sign: number) => Array.from({ length: 6 }, (_, row) => Array.from({ length: 3 }, (_, depth) => [row * 10, sign * (depth + 1) * 10] as const));
const data: TripleData = { inside, sides: { 1: deep(-1), 5: deep(7), 3: wide(-1), 7: wide(7) }, kinds: { 2319: { name: "Momo", look: "1" } }, rules: "" };
const monster = (instId: number, xpos: number, ypos: number, more = {}) => ({ instId, npcId: 2319, index: String(instId), specType: 0, xpos, ypos, ...more });

describe("the field of Tiêu trừ khoái lạc", () => {
  it("puts monsters inside and at the sides", () => {
    const field = fieldOf({ instDict: { 1: monster(1, 2, 3) }, topDict: { 1: { 4: monster(2, 1, 4) } }, leftDict: { 5: { 0: monster(3, 0, 5) } } }, data);
    expect(field.get(1)).toMatchObject({ at: [20, 30], inside: true, name: "Momo1" });
    expect(field.get(2)).toMatchObject({ at: [-20, 40], inside: false });
    expect(field.get(3)).toMatchObject({ at: [50, -10], inside: false });
  });
  it("tells who is gone, who moved and who is new", () => {
    const before = fieldOf({ instDict: { 1: monster(1, 0, 0), 2: monster(2, 1, 0), 3: monster(3, 2, 2) } }, data);
    const after = fieldOf({ instDict: { 2: monster(2, 1, 0), 3: monster(3, 3, 2), 4: monster(4, 0, 0) } }, data);
    const { gone, moved, come } = changeOf(before, after);
    expect([gone, moved, come].map((some) => some.map(({ id }) => id))).toEqual([[1], [3], [4]]);
    expect(doorOf(come[0]!, 1, data)).toEqual([-30, 0]);
    expect(doorOf(come[0]!, 7, data)).toEqual([0, 210]);
  });
  it("lets new monsters that wait come from the end of their own line", () => {
    const [one] = fieldOf({ topDict: { 0: { 2: monster(9, 0, 2) } } }, data).values();
    expect(doorOf(one!, 1, data)).toEqual([-30, 20]);
  });
  it("offers only free neighbours", () => {
    const field = fieldOf({ instDict: [monster(1, 1, 1), monster(2, 1, 2), monster(3, 0, 1, { isLockUp: true }), monster(4, 2, 2)] }, data);
    expect(besides(field, 1).map(({ id }) => id)).toEqual([2]);
  });
  it("knows the next turn and the number on the ground", () => {
    expect(aimOf(turnOf({ npcDir: 1, turnTime: 0, turnType: 0, turnAfter: 3, turnChance: 10 }))).toBe(2);
    expect(aimOf(turnOf({ npcDir: 1, turnTime: 2 }))).toBe(3);
    expect(turnOf({ npcDir: 3, turnType: 3, turnTime: 0 })).toMatchObject({ kind: 3, direction: 3 });
  });
});
