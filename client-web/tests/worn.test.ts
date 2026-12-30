import { expect, test } from "vitest";
import { areWingsBehind, decorationLook, decorationsOf, gearChange, gearOf, glowOf, wingSpot, type WornData } from "../src/game/worn.ts";

const spots = (x: number) => ({ "1": Array.from({ length: 8 }, (_, dir) => [x, dir] as const) });
const data: WornData = { decorations: { 5: ["11", "12", "21", "22", "31", ""] }, heights: {}, skies: [], calm: [], wild: [], figures: [], wings: { stand: spots(1), run: spots(10), rideStand: spots(100), rideRun: spots(1000) } };
test("only what somebody really wears is read", () => {
  expect(gearOf({ wp: "2070270000001", wingResCode: 0, flyerResCode: 2070380000001 })).toEqual({ weapon: "2070270000001", flyer: "2070380000001" });
});
test("the front of a flyer goes on and off with it", () => {
  expect(gearChange("flyer", { cid: 1, resCode: 2, wavCode: 3 }, true)).toEqual({ flyer: "2", flyerFront: "3" });
  expect(gearChange("flyer", { cid: 1 }, false)).toEqual({ flyer: undefined, flyerFront: undefined });
  expect(gearChange("weapon", { cid: 1 }, false)).toEqual({ weapon: undefined });
});
test("wings hang at the place of the figure, moved while it runs or rides", () => {
  expect(wingSpot(data, "1", 3, false, false)).toEqual([1, 3]);
  expect(wingSpot(data, "1", 3, true, false)).toEqual([11, 6]);
  expect(wingSpot(data, "1", 3, false, true)).toEqual([101, 6]);
  expect(wingSpot(data, "2", 3, true, true)).toEqual([0, 0]);
});
test("wings lie behind the body when the face looks to us", () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7].filter(areWingsBehind)).toEqual([0, 1, 7]);
});
test("a weapon shines in the colour of its element, or violet at the highest star", () => {
  expect(glowOf({ ee: 3, ef: true, star: 10 })).toBe("#ff9900");
  expect(glowOf({ ee: 0, ef: false, star: 10 })).toBe("#9900ff");
  expect(glowOf({ ee: 1, ef: false, star: 9 })).toBeUndefined();
});
test("each look of a decoration has its own two pictures, hidden ones are left out", () => {
  const shown = decorationsOf({ 2: { position: "2", did: "5", isShow: "1", showLvl: "2" }, 1: { position: "1", did: "5", isShow: "0", showLvl: "1" }, 3: { position: "3", did: "0", isShow: "1" } });
  expect(shown).toEqual([{ position: 2, show: 5, look: 2 }]);
  expect([decorationLook(data, shown, 2), decorationLook(data, shown, 2, true), decorationLook(data, shown, 1)]).toEqual(["21", "22", undefined]);
  expect(decorationLook(data, [{ position: 2, show: 5, look: 3 }], 2, true)).toBeUndefined();
});
