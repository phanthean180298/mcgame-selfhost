import { expect, test } from "vitest";
import { chestPages, chestPlaces } from "../src/game/chest.ts";
import { Places } from "../src/game/items.ts";

test("the chest opens page by page, from one to five", () => {
  expect([undefined, 0, 1, 3, 9].map((bankSlotNum) => chestPages(bankSlotNum === undefined ? {} : { bankSlotNum }))).toEqual([1, 1, 1, 3, 5]);
});
test("its pages cover all places of the chest and nothing else", () => {
  const all = Array.from({ length: 5 }, (_, page) => chestPlaces(page)).flat();
  expect([all[0], all.at(-1), new Set(all).size]).toEqual([Places.chest[0], Places.chest[1], 150]);
});
