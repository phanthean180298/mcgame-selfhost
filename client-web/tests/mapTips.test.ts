import { expect, test } from "vitest";
import { levelsOf, type MapTips } from "../src/game/mapTips.ts";
import { packMapTips } from "../tools/pack/mapTips.ts";

const packed = (): MapTips => { let text = ""; packMapTips((_, content) => { text = content; }); return JSON.parse(text) as MapTips; };

test("a wild map tells its monsters once each, with the levels of the map and without the boss", () => {
  const { safe, level, roamers } = packed()["2"]!;
  expect([safe, level]).toEqual([false, 5]);
  expect(roamers).toHaveLength(4);
  expect(roamers.map(levelsOf)).toContain("Cấp 6-10");
});
test("a town is safe and has no monsters", () => {
  expect(packed()["1"]).toMatchObject({ safe: true, roamers: [] });
});
test("one level is told as one", () => {
  expect(levelsOf({ name: "", look: "", from: 7, to: 7 })).toBe("Cấp 7");
});
