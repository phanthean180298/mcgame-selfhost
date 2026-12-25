import { expect, test } from "vitest";
import { isPlain, mixOf, shadeIn, shadeKey } from "../src/world/shade.ts";

const colors = { people: { 9: [47, 0] as const }, creatures: { 107: [116, 0] as const, 5: [-300, 60] as const } };
test("colours come from the server first and from the tables else", () => {
  expect(shadeIn(colors, { person: "9" })).toEqual({ hue: 47, light: 0 });
  expect(shadeIn(colors, { hue: 10, creature: "107" })).toEqual({ hue: 10, light: 0 });
  expect(shadeIn(colors, { creature: "5" })).toEqual({ hue: -180, light: 60 });
  expect(shadeIn(colors, { hue: Number.NaN })).toEqual({ hue: 0, light: 0 });
});
test("an unchanged figure shares the plain sheet", () => {
  expect(isPlain({ hue: 0, light: 100 })).toBe(true);
  expect(shadeKey("a", { hue: 0, light: 0 })).toBe("a");
  expect(shadeKey("a", { hue: 116, light: 0 })).toBe("a|116|0");
});
test("no turn changes nothing, a turn keeps grey grey, and light makes darker", () => {
  mixOf({ hue: 0, light: 0 }).forEach((part, at) => expect(part).toBeCloseTo(at % 4 === 0 ? 1 : 0, 6));
  const mix = mixOf({ hue: 116, light: 50 });
  for (const row of [0, 3, 6]) expect(mix[row]! + mix[row + 1]! + mix[row + 2]!).toBeCloseTo(0.5, 2);
});
