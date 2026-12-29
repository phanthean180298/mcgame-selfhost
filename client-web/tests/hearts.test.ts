import { expect, test } from "vitest";
import { comboWords, heartOf, heartsOf, placeFor, rateOf, type HeartData } from "../src/game/hearts.ts";

const hole = { diamonds: 5, level: 3, gold: 350 };
const data: HeartData = {
  families: [{ first: 10, color: 0, name: "Tim", picture: "", kind: 2, prop: 1, words: "", amounts: [10_000, 20_000], melts: [1, 2] }],
  combos: { 1101: { name: "Mũi Tên", kinds: [1, 1], lines: [3], prop: 4, amounts: [70_000], most: 1 } },
  vessels: { 11: { name: "Một", dust: 1, gold: 1, rate: 1.2, lines: [3] } },
  holes: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((at) => [10 + at, { ...hole, kind: at === 2 ? 1 : -1 }])),
};
const hearts = heartsOf({ bag: { shou: { 11: { itemId: 11, n: 3 } } }, data: { hadActHole: { 1: { 1: 10, 2: -1, 3: -1 } }, hadActCombine: { 1: { 1101: { color: 1, talent: 20_000 } } }, heartBoxLev: { 1: 1 } } });

test("a heart knows its colour from its number", () => {
  expect(heartOf(11, data)).toMatchObject({ color: 1, amount: 20_000, melts: 2 });
  expect(heartOf(12, data)).toBeUndefined();
});
test("holes are filled, empty or shut", () => {
  expect(hearts.holes[0]!.slice(0, 4)).toEqual([10, 0, 0, undefined]);
  expect(hearts.bag[1]).toEqual([{ id: 11, count: 3 }]);
});
test("a heart goes to the first empty hole that takes its kind", () => {
  expect(placeFor(heartOf(11, data)!, 0, hearts, data)).toBe(2);
});
test("combinations count talent and the rate of the vessel", () => {
  expect(comboWords(0, hearts, data)).toEqual([{ place: 1, name: "Mũi Tên", lines: [3], gives: "Công VL +16.8" }]);
});
test("chances of fusing", () => {
  expect(rateOf(0, 5)).toBe(100);
  expect(rateOf(4, 2)).toBe(1);
  expect(rateOf(5, 5)).toBe(0);
});
