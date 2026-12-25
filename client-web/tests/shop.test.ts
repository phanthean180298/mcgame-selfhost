import { expect, test } from "vitest";
import { costOf, GOLD, SILVER, type Good, type Pay } from "../src/game/shop.ts";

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
