import { expect, test } from "vitest";
import type { Session } from "../src/game/session.ts";
import { buyOffer, vipShopOf } from "../src/game/vipShop.ts";

const answer = { flag: true, reflashTime: 5000, vipShop: [{ id: 4348, type: 19, itemId: 1908, gold: 360, priceAll: 368, flag: false }, { id: 4283, type: 29, itemId: 3547, gold: 858, priceAll: 858, flag: true }], shopDynamic: [{ cName: "An", type: 29, itemId: 3547, time: 1 }, { cName: "Bình", type: 19, itemId: 1908, time: 2 }] };
const sessionWith = (told: unknown): { readonly session: Session; readonly calls: unknown[][] } => {
  const calls: unknown[][] = [];
  return { calls, session: { ask: async (...call: unknown[]) => { calls.push(call); return told; } } as unknown as Session };
};

test("offers carry the lower price, and the newest buyer stands first", () => {
  const shop = vipShopOf(answer)!;
  expect(shop.offers[0]).toEqual({ id: 4348, equipment: true, template: 1908, price: 360, before: 368, isSold: false });
  expect(shop.offers[1]!.isSold).toBe(true);
  expect(shop.bought.map(({ who }) => who)).toEqual(["Bình", "An"]);
});
test("there is no shop for those who are not VIP", () => {
  expect(vipShopOf({ flag: false })).toBeUndefined();
});
test("a bought thing is sold out at once, a refused one is not", async () => {
  const shop = vipShopOf(answer)!;
  const { session, calls } = sessionWith({ flag: true, shopDynamic: [] });
  expect((await buyOffer(session, shop, 4348))!.offers[0]!.isSold).toBe(true);
  expect(calls).toEqual([["buyVipShopItem", 4348, 1]]);
  expect(await buyOffer(sessionWith({ flag: false }).session, shop, 4348)).toBeUndefined();
});
