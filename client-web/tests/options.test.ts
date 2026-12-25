import { expect, test } from "vitest";
import { isOn, MOST_PEOPLE, shownOf, viewOf } from "../src/game/options.ts";

test("settings count as on however the server wrote them", () => {
  expect([true, "true", 1, "1"].map((value) => isOn(value))).toEqual([true, true, true, true]);
  expect([false, "false", 0, undefined, null].map((value) => isOn(value))).toEqual([false, false, false, false, false]);
  expect(isOn(undefined, true)).toBe(true);
  expect(isOn(0, true)).toBe(false);
});
test("a missing or broken limit shows everybody the original would show", () => {
  expect(viewOf({})).toEqual({ hidesPeople: false, hidesNames: false, most: MOST_PEOPLE });
  expect(viewOf({ maxView: "x", hc: 1 })).toEqual({ hidesPeople: true, hidesNames: false, most: MOST_PEOPLE });
});
test("only the nearest people stay when there are too many", () => {
  const all = [["a", 300], ["b", 10], ["c", 50]] as const;
  expect([...shownOf(all, viewOf({ maxView: 2 }))]).toEqual(["b", "c"]);
  expect(shownOf(all, viewOf({ maxView: 0 })).size).toBe(0);
  expect(shownOf(all, viewOf({ hc: true })).size).toBe(0);
  expect(shownOf(all, viewOf({})).size).toBe(3);
});
