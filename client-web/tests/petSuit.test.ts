import { expect, test } from "vitest";
import type { Owned } from "../src/game/items.ts";
import { coloursOf, wornTogether } from "../src/game/petSuit.ts";
import { suitLines, type NameTables } from "../src/game/tips.ts";

const piece = (id: number, color: number): Owned => ({ id, color, equipment: true, template: id, place: 1000 + id, count: 1, stars: 0, prefix: 0, bound: true, bonuses: [] });
const names = { suits: { 2: "Giới hạn HP", 13: "Chính xác" } } as unknown as NameTables;
const suit = { name: "Thánh Hy", words: "", bonuses: [[2, 25], [13, 8]] } as const;

test("six orange pieces light every line at twice its number", () => {
  const lines = suitLines(suit, names, false, coloursOf([4, 4, 4, 4, 4, 4], false)).slice(2);
  expect(lines).toEqual([{ words: "Giới hạn HP: 50% (2 bộ)", colour: 4 }, { words: "Chính xác: 16 (3 bộ)", colour: 4 }]);
});
test("a line counts with the worst colour it needs, and stays grey without enough pieces", () => {
  expect(coloursOf([4, 4, 3, 2, 1], false)).toEqual([4, 3, 2, 0, 0]);
  expect(suitLines(suit, names, false).slice(2)[0]).toEqual({ words: "Giới hạn HP: 12%-50% (2 bộ)", tone: "off" });
});
test("the last two pieces give all lines together", () => {
  expect(coloursOf([4, 3], true)).toEqual([3, 3, 3, 3, 3]);
  expect(coloursOf([4], true)).toEqual([0, 0, 0, 0, 0]);
});
test("only pieces on the same pet and of the same kind belong together", () => {
  const things = new Map([1, 2, 7, 9].map((id) => [id, piece(id, 4)]));
  const pets = new Map([[1, { equ1: 1, equ2: 2, equ7: 7 }], [2, { equ1: 9 }]]) as never;
  expect(wornTogether(piece(1, 4), pets, things).pieces.map(({ id }) => id)).toEqual([1, 2]);
  expect(wornTogether(piece(7, 4), pets, things)).toMatchObject({ whole: true, pieces: [{ id: 7 }] });
  expect(wornTogether(piece(5, 4), pets, things).pieces).toEqual([]);
});
