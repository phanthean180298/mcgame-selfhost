import { expect, test } from "vitest";
import { amountWords, chipsOf, freePlace, leftWords, partOf, soulTreeOf, sumOf } from "../src/game/trueSoul.ts";

test("the answer of the server becomes places, forms and the form in use", () => {
  const soul = soulTreeOf({ tid: "12", actArr: { 1: 3 }, actLimitObj: { 14: 5000 }, useSid: 3, chipBag: { 1: { chipId: 2, chipNum: 4 }, 3: { chipId: 2, chipNum: 1 } }, excBag: {} });
  expect([soul.level, [...soul.forms], soul.worn, soul.ends.get(14)]).toEqual([12, [3, 14], 3, 5000]);
  expect([chipsOf(soul.bag, 2), freePlace(soul.bag, 100), freePlace(soul.exchange, 3)]).toEqual([5, 2, 1]);
  expect(freePlace(new Map([[1, { chip: 1, count: 1 }]]), 1)).toBeUndefined();
});
test("the tree shows the ten levels with the next one", () => {
  expect([0, 9, 10, 49, 50].map((level) => partOf(level, 50))).toEqual([0, 0, 1, 4, 4]);
});
test("bonuses add up and are written as in the original", () => {
  expect([...sumOf([[[1, 200], [13, 40]], [[1, 35]]])]).toEqual([[1, 235], [13, 40]]);
  expect([amountWords(1, 235), amountWords(13, 40), amountWords(59, 60)]).toEqual(["235", "0.4", "0.6%"]);
  expect(leftWords(((26 * 60) + 5) * 60_000)).toBe("Còn 1 ngày 2 giờ 5 phút");
});
