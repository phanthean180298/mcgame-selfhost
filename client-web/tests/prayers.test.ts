import { expect, test } from "vitest";
import { circleOf, type PrayerData } from "../src/game/prayers.ts";

const grow = (step: number, count: number): number[] => Array.from({ length: count }, (_, at) => at * step);
const data: PrayerData = { names: [], gives: [], ranks: ["", "Lính Mới", "Binh Nhì"], rules: "", exp: grow(100, 31).slice(1), limits: Array.from({ length: 30 }, () => 2), defence: grow(6, 31), power: grow(10, 31) };

test("counts the experience from the start of the level", () => {
  expect(circleOf({ praType: 1, buff: 2, exp: 250, goldNum: 7, elementNum: 3 }, data)).toMatchObject({ level: 2, exp: 50, need: 100, part: 0.5, now: 0.12, next: 0.18, rank: "Binh Nhì", gold: 7, elements: 3 });
});
test("the circles from the fifth on use the other table", () => {
  expect(circleOf({ praType: 5, buff: 1, exp: 100 }, data)).toMatchObject({ now: 0.1, next: 0.2 });
});
test("a full circle has no next level", () => {
  expect(circleOf({ praType: 8, buff: 30, exp: 3000 }, data)).toMatchObject({ next: undefined, rank: undefined, part: 1, need: 0 });
});
test("an empty answer gives nothing", () => { expect(circleOf({}, data)).toBeUndefined(); });
