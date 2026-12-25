import { expect, test } from "vitest";
import { bagOf, holeFor, inlaidOf, leftOf, propWords, type Stone } from "../src/game/petStones.ts";

const stone: Stone = { name: "", picture: "", level: 5, next: 0, prop: 1, amount: 270, silver: 0, melts: 3, isEnergy: false };
test("stones keep their place in a bag with gaps", () => {
  expect(bagOf([null, [5, 2, 0], null, [12, 1, 60901]])).toEqual([{ place: 1, id: 5, count: 2, skill: 0 }, { place: 3, id: 12, count: 1, skill: 60901 }]);
});
test("a piece of gear without stones", () => {
  expect(inlaidOf(-1).size).toBe(0);
  expect(inlaidOf({ 1: [12, 0, 60901] }).get(1)).toEqual({ id: 12, skill: 60901 });
});
test("only stones with energy go into the first hole", () => {
  expect(holeFor(stone, new Map())).toBe(2);
  expect(holeFor({ ...stone, isEnergy: true }, new Map())).toBe(1);
  expect(holeFor(stone, new Map([2, 3, 4, 5, 6].map((hole) => [hole, { id: 1, skill: 0 }])))).toBeUndefined();
});
test("chosen stones are taken off their pile", () => {
  const pile = { place: 1, id: 5, count: 2, skill: 0 };
  expect(leftOf(pile, [pile, undefined, pile])).toBe(0);
  expect(propWords(stone)).toBe("HP +270");
});
