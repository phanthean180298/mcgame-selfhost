import { expect, test } from "vitest";
import { LENGTHS as HOURS, placeOf } from "../src/game/huntBooks.ts";
import { GOLD, SILVER, type Good } from "../src/game/shop.ts";
import { rowsOf } from "../tools/pack/names.ts";
import { packShops } from "../tools/pack/shops.ts";

const files = new Map<string, string>();
packShops((name, data) => void files.set(name, data));
const { people, big } = JSON.parse(files.get("data/shops.json")!) as { people: Record<string, readonly Good[]>; big: readonly (readonly [string, readonly Good[]])[] };
const books = people["137"]!;
/** The original sells the same goods for gold and for silver at this rate. The owner asked for ten times the price, then for half of that. */
const [SILVER_OF_GOLD, TIMES] = [5000, 5];

test("the shop of hunting books has three kinds for 1, 3, 6 and 12 hours, for silver alone", () => {
  const names = new Map(rowsOf("TBL_ITEM_TEMPLATE").map(({ id, name }) => [Number(id), name!]));
  expect(books.map(([, , item]) => names.get(item)!.toLowerCase())).toEqual(["Sách Gặp Địch Tại Chỗ", "Sách Gặp Đầy Quái", "Sách Gặp Địch Điên Cuồng"].flatMap((name) => HOURS.map((hours) => `${name} (${hours} giờ)`.toLowerCase())));
  expect(books.every(([, , , prices]) => prices.length === 1 && prices[0]![0] === SILVER)).toBe(true);
});
test("a hunting book costs five times its gold price in silver", () => {
  const gold = new Map(big.flatMap(([, goods]) => goods).filter(([, , , prices]) => prices[0]![0] === GOLD).map(([, , item, prices]) => [item, prices[0]![1]]));
  const both = books.filter(([, , item]) => gold.has(item));
  expect(both).toHaveLength(5);
  for (const [, , item, prices] of both) expect(prices[0]![1]).toBe(gold.get(item)! * SILVER_OF_GOLD * TIMES);
});
test("longer books of every kind are cheaper by the hour at the same rate", () => {
  for (let kind = 0; kind < books.length; kind += HOURS.length) {
    const [one, three, six, twelve] = books.slice(kind, kind + HOURS.length).map(([, , , prices]) => prices[0]![1]);
    expect([three! / one!, six! / three!, twelve! / six!]).toEqual([7 / 3, 2, 2]);
  }
});
test("no two books stand on each other, on a wide or a narrow screen", () => {
  for (const across of [4, 2]) expect(new Set(books.map((_, index) => JSON.stringify(placeOf(index, across)))).size).toBe(books.length);
});
