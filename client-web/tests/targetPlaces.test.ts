import { expect, test } from "vitest";
import { facePlaces } from "../src/game/targetPlaces.ts";
import { forOwnPet } from "../tools/pack/ownPet.ts";

const order = (guest: boolean, top: number): readonly number[] => facePlaces(guest).filter((one) => one.top === top).toSorted((one, two) => one.left - two.left).map(({ place }) => place);

test("the faces stand as in the original: theirs left, ours right, the pets below", () => {
  expect(order(false, 2)).toEqual([4, 2, 0, 1, 3, 13, 11, 10, 12, 14]);
  expect(order(false, 34)).toEqual([9, 7, 5, 6, 8, 18, 16, 15, 17, 19]);
  expect(facePlaces(false).find(({ place }) => place === 13)?.left).toBe(170);
});
test("whoever was attacked has the own side at the right too", () => {
  expect(order(true, 2)).toEqual([14, 12, 10, 11, 13, 3, 1, 0, 2, 4]);
  expect(new Set(facePlaces(true).map(({ place }) => place)).size).toBe(20);
});
test("Tấn Tiệp of the hunter is for the own pet, that of the boss stays", () => {
  const row = { codeName: "SKILL467201", targetType: "8", areaAttack: "4", targetNum: "8", description: "Tăng 30% tốc độ tấn công, 7% né \n tránh cho 8 thành viên trong nhóm" };
  expect(forOwnPet(row)).toMatchObject({ targetType: "3", areaAttack: "-1", targetNum: "1", description: "Tăng 30% tốc độ tấn công, 7% né \n tránh cho pet đang ra trận" });
  const boss = { ...row, codeName: "SKILL517101" };
  expect(forOwnPet(boss)).toBe(boss);
});
