import { expect, test } from "vitest";
import { gearPlace, openingCost, raising, whyNotRead, whyNotWear } from "../src/game/petCare.ts";
import type { ItemRow } from "../src/ui/data.ts";

const pet = { level: 40, creatureData: { id: "108", classId: "3", qLevel: "2" } };
const gear = (level: number, classes: readonly number[], only: readonly number[] = []): ItemRow => ["Chuông", "", "", level, 0, classes, 2, 902, only];
const book = (classes: readonly number[], quality: number): ItemRow => ["Sách", "", "", 1, 0, classes, 2, 506, [], quality];

test("gear belongs to the place its type names", () => {
  expect(gearPlace(gear(1, []))).toBe(3);
  expect(gearPlace(book([3], 1))).toBeUndefined();
});
test("gear asks for level, kind and sometimes one pet", () => {
  expect(whyNotWear(pet, gear(40, [3], [108]))).toBeUndefined();
  expect(whyNotWear(pet, gear(41, [3]))).toBe("Pet cần cấp 41");
  expect(whyNotWear(pet, gear(1, [4]))).toBe("Không hợp hệ pet này");
  expect(whyNotWear(pet, gear(1, [3], [109]))).toBe("Dành riêng cho pet khác");
});
test("books ask for kind and quality", () => {
  expect(whyNotRead(pet, book([3], 2))).toBeUndefined();
  expect(whyNotRead(pet, book([3], 3))).toBe("Pet chưa đủ phẩm chất");
  expect(whyNotRead(pet, book([1], 1))).toBe("Không hợp hệ pet này");
});
test("places six to fifteen cost gold, more for better pets", () =>
  expect([5, 6, 15, 16].map((place) => openingCost(pet, place))).toEqual([undefined, 30, 1380, undefined]));
test("raising a skill costs one thing at level one, three at level two and ends at three", () =>
  expect([1, 2, 3].map((level) => raising(pet, level))).toEqual([{ item: 1366, count: 1 }, { item: 1366, count: 3 }, undefined]));
