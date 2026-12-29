/** The shares of whole sets are those of the original. */
import { expect, test } from "vitest";
import { shiningSet, signedSet } from "../src/game/setBonus.ts";

test("a whole orange set of the best prefix with one signature gives 40 and 20 in a hundred", () => {
  expect(signedSet({ makerActive: true, qualityType: 20 })).toEqual(["Bộ trang bị chữ ký", "HP 40%", "Công vật lý 20%", "Công ma pháp 20%"]);
});
test("nothing is written without a set", () => {
  expect(signedSet({ makerActive: false, qualityType: 20 })).toEqual([]);
  expect(signedSet({ makerActive: true, qualityType: 0 })).toEqual([]);
  expect(shiningSet({ starType: 0 })).toEqual([]);
});
test("ten stars on every piece give 30 and 15 in a hundred", () => {
  expect(shiningSet({ starType: 10 }).slice(1)).toEqual(["HP 30%", "Công vật lý 15%", "Công ma pháp 15%"]);
});
