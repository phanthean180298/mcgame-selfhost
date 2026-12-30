import { expect, test } from "vitest";
import { costOfPlaces } from "../src/game/petPlaces.ts";
import { needOf } from "../src/game/moneyLock.ts";

const now = { open: 6, most: 720, books: 0, price: 20 };
test("a press opens the places up to that one", () => {
  expect(costOfPlaces(now, 7)).toEqual({ from: 6, to: 7, count: 1, books: 0, missing: 1, gold: 20 });
  expect(costOfPlaces(now, 12).count).toBe(6);
  expect(costOfPlaces(now, 18)).toMatchObject({ to: 18, count: 12, gold: 240 });
  expect(costOfPlaces({ ...now, open: 18 }, 36)).toMatchObject({ count: 18, gold: 360 });
});
test("books go first and only the missing ones cost gold", () => {
  expect(costOfPlaces({ ...now, books: 4 }, 12)).toMatchObject({ books: 4, missing: 2, gold: 40 });
  expect(costOfPlaces({ ...now, books: 50 }, 12)).toMatchObject({ books: 6, missing: 0, gold: 0 });
});
test("an open place and one past the end open nothing", () => {
  expect(costOfPlaces(now, 6).count).toBe(0);
  expect(costOfPlaces({ ...now, open: 720 }, 721).count).toBe(0);
});
test("only free gold asks for the lock", () => {
  const pay = { silver: "moneyBind", gold: "goldBind" } as const;
  expect(needOf("openPetPlaces", [6, 7, 0, 20, "gold"], pay)).toBe("gold");
  expect(needOf("openPetPlaces", [6, 7, 0, 20, "goldBind"], pay)).toBeUndefined();
});
