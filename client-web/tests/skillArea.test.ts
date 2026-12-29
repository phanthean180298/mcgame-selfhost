import { expect, test } from "vitest";
import { areaOf, type Fighter, type Skill, type Standing } from "../src/game/battle.ts";

const one = (place: number, alive = true): Standing => ({ about: { place, id: String(place), kind: place < 10 ? "creature" : "hero" } as unknown as Fighter, alive });
const field = (dead: readonly number[] = [], places = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15]): readonly Standing[] => places.map((place) => one(place, !dead.includes(place)));
const skill = (area: number, targets: number, target = 4): Skill => ({ id: 1, name: "", icon: "", target, mp: 0, sp: 0, level: 1, area, targets });
const reached = (area: number, targets: number, place: number, all = field(), target = 4): readonly number[] => areaOf(skill(area, targets, target), one(10).about, place, all, false);

test("a skill without an area reaches only the one it is aimed at", () => {
  expect(reached(0, 5, 3)).toEqual([3]);
});
test("a row spreads from the chosen one to both sides, and moves with the mouse", () => {
  expect(reached(2, 3, 0)).toEqual([0, 2, 1]);
  expect(reached(2, 3, 9)).toEqual([9, 7, 5]);
});
test("a pair is the chosen one and whoever stands before or behind", () => {
  expect(reached(1, 2, 6)).toEqual([1, 6]);
  expect(reached(1, 2, 1)).toEqual([6, 1]);
});
test("a cross holds the pair and both neighbours", () => {
  expect(reached(3, 4, 5)).toEqual([0, 7, 6, 5]);
});
test("any holds the chosen one and the first living others by place, as the server decides", () => {
  expect(reached(4, 3, 9, field([0], [9, 3, 0, 5, 1, 7, 10]))).toEqual([1, 3, 9]);
});
test("a fallen one in a row uses up a target and is not reached", () => {
  expect(reached(2, 3, 0, field([2]))).toEqual([0, 1]);
});
test("a skill for friends stays on our side", () => {
  expect(reached(4, 10, 15, field(), 8)).toEqual([10, 15]);
});
