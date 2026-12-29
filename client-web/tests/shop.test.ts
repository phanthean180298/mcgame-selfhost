import { expect, test } from "vitest";
import { costOf, GOLD, isSold, POINT, SILVER, type Good, type Pay } from "../src/game/shop.ts";
import { packShops } from "../tools/pack/shops.ts";

const bound: Pay = { silver: "moneyBind", gold: "goldBind" };
const currencies = { 16: ["xP23", "Điểm Thất Tịch"] } as const;
const good = (prices: Good[3], unbound = 0): Good => [7, 0, 100, prices, unbound, 0, []];

test("a price is paid with the chosen money", () => {
  const self = { moneyBind: 90, money: 500 };
  expect(costOf(good([[SILVER, 40]]), 3, self, bound, currencies)).toEqual([{ key: "moneyBind", name: "N.phiếu", amount: 120, enough: false }]);
  expect(costOf(good([[SILVER, 40]]), 3, self, { ...bound, silver: "money" }, currencies)[0]).toMatchObject({ key: "money", enough: true });
});
test("some goods take only free money, whatever the player chose", () => {
  expect(costOf(good([[GOLD, 5]], 1), 1, { goldBind: 100, gold: 0 }, bound, currencies)[0]).toMatchObject({ key: "gold", enough: false });
});
test("bonus points and the medicines for loyalty and life are no longer sold", () => {
  expect(isSold(good([[POINT, 30]]))).toBe(false);
  expect(isSold([7, 0, 425, [[SILVER, 500]], 0, 0, []])).toBe(false);
  expect(isSold(good([[SILVER, 40]]))).toBe(true);
});
test("the shop of the pet arena has its goods, though no person keeps it", () => {
  const files = new Map<string, string>();
  packShops((name, data) => void files.set(name, data));
  const goods = (JSON.parse(files.get("data/shops.json")!) as { people: Record<string, readonly Good[]> }).people["98"]!;
  const POINTS_OF_ARENA = 19;
  expect(goods).toHaveLength(50);
  expect(goods.every(([, , , prices]) => prices.length === 1 && prices[0]![0] === POINTS_OF_ARENA)).toBe(true);
  expect(goods[0]!.slice(0, 4)).toEqual([4358, 0, 3473, [[POINTS_OF_ARENA, 20000]]]);
  expect(goods.slice(-6).map(([, , item]) => item)).toEqual([2569, 5119, 5120, 5000, 5001, 6501]);
});
