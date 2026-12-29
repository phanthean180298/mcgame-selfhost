import { expect, test } from "vitest";
import { closetOf, givenBy, goldFor, pilesOf, readiness, SetType, type Dress, type DressSet } from "../src/game/wardrobe.ts";

const words = JSON.stringify({ book: { 1001: 1, 1002: 0 }, recipe: { 1001: 2, 2001: 7, 2002: 0 }, bag: { crystal: 70, jewel: 20 }, score: 60, extract: 1, fakeDressId: 1001 });
const dress = (id: number): Dress => ({ id, kind: 1, name: "", gear: 0, set: 0, crystals: 75, jewels: 15, gives: [[1, 100], [4, 25]], looks: ["1", "2"] });
const set = (type: number): DressSet => ({ name: "", words: "", picture: "", color: 0, type, kind: 1, score: 1, place: 1 });
test("the closet is read from the text of the server", () => {
  const closet = closetOf(words);
  expect([...closet.active]).toEqual([1001]);
  expect([...closet.sets]).toEqual([[1001, 2], [2001, 7]]);
  expect([closet.crystals, closet.jewels, closet.score, closet.freeDraws, ...closet.shown]).toEqual([70, 20, 60, 0, 1001]);
});
test("a new character has an empty closet and one free draw", () => {
  expect(closetOf(undefined)).toMatchObject({ crystals: 0, score: 0, freeDraws: 1 });
});
test("only activated clothes add their numbers", () => {
  expect([...givenBy([dress(1001), dress(1002)], closetOf(words))]).toEqual([[1, 100], [4, 25]]);
});
test("only what is missing has to be bought", () => {
  expect(goldFor(dress(1), closetOf(words))).toBe(5);
  expect(goldFor(dress(1), closetOf(undefined))).toBe(75 + 15 * 5);
});
test("sets and pieces lie apart", () => {
  const sets = { 1001: set(SetType.whole), 2001: set(SetType.piece) };
  expect(pilesOf({ sets }, closetOf(words), SetType.piece)).toEqual([[2001, 7]]);
});
test("a dress is marked when its set is there, and otherwise when all is there", () => {
  const closet = closetOf(words);
  const [none, few, all] = [{ ...dress(1), set: 1003 }, { ...dress(1), set: 1001 }, { ...dress(1), set: 1001, crystals: 70 }];
  expect([none, few, all].map((one) => readiness(one, closet))).toEqual(["none", "set", "all"]);
});
