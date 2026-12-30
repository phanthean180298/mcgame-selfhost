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
  expect(goods).toHaveLength(49);
  expect(goods.every(([, , , prices]) => prices.length === 1 && prices[0]![0] === POINTS_OF_ARENA)).toBe(true);
  expect(goods[0]!.slice(0, 4)).toEqual([4358, 0, 3473, [[POINTS_OF_ARENA, 20000]]]);
  expect(goods.slice(-6).map(([, , item]) => item)).toEqual([4769, 4771, 2569, 5000, 5001, 6501]);
});
test("no shop sells the chests of Mật Bảo recipes, which the owner took out of the game", () => {
  const files = new Map<string, string>();
  packShops((name, data) => void files.set(name, data));
  const { people, big } = JSON.parse(files.get("data/shops.json")!) as { people: Record<string, readonly Good[]>; big: readonly (readonly [string, readonly Good[]])[] };
  const sold = [...Object.values(people), ...big.map(([, goods]) => goods)].flat().filter(([, isEquipment]) => isEquipment === 0).map(([, , item]) => item);
  expect(sold.filter((item) => item === 5119 || item === 5120)).toEqual([]);
});
test("the shop of the arena of ordinary pets is about a quarter cheaper in round prices, with bags of pets for the books", () => {
  const files = new Map<string, string>();
  packShops((name, data) => void files.set(name, data));
  const { people, currencies: names } = JSON.parse(files.get("data/shops.json")!) as { people: Record<string, readonly Good[]>; currencies: Record<string, readonly string[]> };
  const [WILD_POINTS, PILL, FOUR_BEASTS, BAG] = [245, 408, [6693, 6797, 6861, 6974], 2000];
  const LOI_LAN_ANH = 7036;
  const ILLUSION = [3731, 3732, 3733, 3734, 3735];
  const BOOK_BAGS = [1000031, 1000032, 1000033];
  const priced = (shop: string): Map<number, number> => new Map(people[shop]!.map(([, , item, prices]) => [item, prices[0]![1]!]));
  const [arena, wild] = [priced("98"), priced("136")];
  expect(names[WILD_POINTS]).toEqual(["wildPnt", "Điểm Hoang Thú"]);
  expect(people["136"]!.every(([, , , prices]) => prices.length === 1 && prices[0]![0] === WILD_POINTS)).toBe(true);
  expect([wild.size, wild.get(PILL), people["136"]![0]![2]]).toEqual([56, 1000, PILL]);
  expect(BOOK_BAGS.map((item) => [arena.get(item), wild.get(item)])).toEqual([[10000, 10000], [undefined, 10000], [undefined, 15000]]);
  const shared = [...wild].filter(([item]) => arena.has(item) && !BOOK_BAGS.includes(item));
  expect(shared).toHaveLength(25);
  for (const [item, price] of shared) {
    const old = arena.get(item)!;
    expect(price).toBeLessThan(old);
    if (old >= 100) expect(price % 50).toBe(0);
  }
  const bags = [...wild].filter(([item]) => !arena.has(item) && item !== PILL && !ILLUSION.includes(item) && !BOOK_BAGS.includes(item));
  expect(ILLUSION.map((item) => wild.get(item))).toEqual([1500, 1500, 1500, 1500, 1500]);
  expect(bags).toHaveLength(22);
  expect(wild.has(LOI_LAN_ANH)).toBe(false);
  expect(Object.entries(people).filter(([, goods]) => goods.some(([, isEquipment, item]) => isEquipment === 0 && item === LOI_LAN_ANH)).map(([shop]) => shop)).toEqual(["123"]);
  for (const [item, price] of bags) expect(price).toBe(BAG * (FOUR_BEASTS.includes(item) ? 2 : 1));
});
