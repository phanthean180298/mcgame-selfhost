import { expect, test } from "vitest";
import { exchange, leftOf, limitWords, MOST_AT_ONCE, takenBy, type PointGood } from "../src/game/pointShop.ts";

const good: PointGood = { id: 327, equipment: false, template: 4162, bound: true, cost: 13_500, tab: 1, limit: 3, most: 2 };
test("a limit counts down and never below nothing", () => {
  expect(leftOf(good, {})).toBe(2);
  expect(leftOf(good, { 3: { 327: 1 } })).toBe(1);
  expect(leftOf(good, { 3: { 327: 9 }, 1: { 327: 0 } })).toBe(0);
  expect(leftOf({ ...good, limit: 0, most: 0 }, {})).toBe(MOST_AT_ONCE);
  expect(limitWords(good, {})).toBe("Lượng đổi trong tháng：2");
});
test("the counts of the server are read by kind of limit", async () => {
  const taken = await takenBy({ ask: async () => ({ dayDict: {}, weekDict: { 1: 5 }, monthDict: { 327: 1 }, totalDict: {} }) } as never);
  expect(taken[2]).toEqual({ 1: 5 });
  expect(leftOf(good, taken)).toBe(1);
  const after = await exchange({ askUnless: async () => ({ 327: 2 }) } as never, good, 1, taken);
  expect([leftOf(good, after), after[2]]).toEqual([0, { 1: 5 }]);
});
