import { expect, test } from "vitest";
import { insideOf, keptPlace } from "../src/ui/dragBox.ts";

const [box, screen] = [{ width: 100, height: 50 }, { width: 400, height: 300 }];
test("the box stays whole on the screen", () => {
  expect(insideOf([30, 40], box, screen)).toEqual([30, 40]);
  expect(insideOf([-9, 999], box, screen)).toEqual([0, 250]);
  expect(insideOf([999, -9], box, screen)).toEqual([300, 0]);
  expect(insideOf([20, 20], box, { width: 80, height: 40 })).toEqual([0, 0]);
});
test("only a real place is taken from the device", () => {
  expect(keptPlace("[5,6]")).toEqual([5, 6]);
  for (const words of [null, "", "x", "[1]", "[1,null]", "{}"]) expect(keptPlace(words)).toBeUndefined();
});
