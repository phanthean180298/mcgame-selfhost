/** The cart of the big shop and the two side bags. */
import { describe, expect, test } from "vitest";
import { MOST_GOODS, orderOf, totalOf, whyNotInCart } from "../src/game/cart.ts";
import { GOLD, POINT, SILVER, type Good } from "../src/game/shop.ts";
import { sideBagOf } from "../src/game/sideBag.ts";

const good = (id: number, kind = GOLD, each = 10, unbound = 0): Good => [id, 0, 2003, [[kind, each]], unbound, 0, []];
describe("cart", () => {
  test("adds up what everything costs and orders by the place in the shop", () => {
    const cart = [{ good: good(7), count: 3 }, { good: good(9, GOLD, 25), count: 2 }];
    expect(totalOf(cart)).toBe(80);
    expect(orderOf(cart)).toEqual({ 7: 3, 9: 2 });
  });
  test("refuses other money, goods for free gold only, the same thing twice and a full cart", () => {
    const cart = [{ good: good(7), count: 1 }];
    expect(whyNotInCart(cart, good(8))).toBeUndefined();
    for (const one of [good(8, SILVER), good(8, POINT), good(8, GOLD, 10, 1), good(7)]) expect(whyNotInCart(cart, one)).toBeTypeOf("string");
    expect(whyNotInCart(Array.from({ length: MOST_GOODS }, (_, id) => ({ good: good(id + 1), count: 1 })), good(99))).toBe("Xe hàng đã đầy");
  });
});
test("a side bag is read by its places, which start at 1", () => {
  const bag = sideBagOf({ tempbagNum: 2, tempSlotNum: 12, tempList: { 3: { id: 5, tid: 600, stackNum: 8 } } });
  expect([bag.pages, bag.size, bag.things.get(3)?.count]).toEqual([2, 12, 8]);
  expect(sideBagOf({}).size).toBe(0);
});
