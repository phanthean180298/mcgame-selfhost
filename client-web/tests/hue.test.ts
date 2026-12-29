import { expect, test } from "vitest";
import { hueFilter, turnOf } from "../src/world/hue.ts";

test("the turn is a whole number of radians, as in the original", () => {
  expect([0, 35, 57].map(turnOf)).toEqual([0, 0, 0]);
  expect([58, 114, 115, 171, 172, 180, 400].map(turnOf)).toEqual([57, 57, 115, 115, 172, 172, 172]);
  expect([-35, -58, -180].map(turnOf)).toEqual([0, -57, -172]);
  expect(turnOf(Number.NaN)).toBe(0);
});
test("a code that turns nothing needs no filter", () => {
  expect(hueFilter(35)).toBe("");
  expect(hueFilter(120)).toBe("hue-rotate(115deg)");
});
