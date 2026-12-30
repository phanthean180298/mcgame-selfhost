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
const team = (dead: readonly number[] = []): readonly Standing[] => [10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((place) => {
  const { about, alive } = one(place, !dead.includes(place));
  return { about: { ...about, kind: place < 15 ? "hero" : "pet" }, alive };
});
test("any takes a team of players column by column, the character before its pet, as the server decides", () => {
  expect(reached(4, 5, 14, team(), 8)).toEqual([10, 15, 11, 16, 14]);
  expect(reached(4, 5, 14, team([15]), 8)).toEqual([10, 11, 16, 12, 14]);
});
test("a place keeps its rank when the character and its pet change places", () => {
  const swapped = team().map(({ about, alive }) => ({ about: about.place === 11 ? { ...about, kind: "pet" as const } : about.place === 16 ? { ...about, kind: "hero" as const } : about, alive }));
  const leads = new Set([10, 11, 12, 13, 14]);
  expect(areaOf(skill(4, 4, 8), one(10).about, 14, swapped, false, leads)).toEqual([10, 15, 11, 14]);
});
test("a fallen one in a row uses up no target, and a row ends with its last one", () => {
  expect(reached(2, 2, 1, field([0], [0, 1, 2, 10]))).toEqual([1, 2]);
  expect(reached(2, 3, 0, field([2]))).toEqual([0, 1, 4]);
  expect(reached(2, 3, 1, field([0, 2], [0, 1, 2, 5, 6, 7, 10]))).toEqual([1]);
});
test("a pair takes nobody else when one of the two is gone", () => {
  expect(reached(1, 2, 6, field([1]))).toEqual([6]);
});
test("a cross takes the nearest for a place without anybody alive", () => {
  expect(reached(3, 4, 5, field([7]))).toEqual([0, 6, 5, 2]);
  expect(reached(3, 4, 0, field([5]))).toEqual([2, 1, 0, 7]);
  expect(reached(3, 4, 2, field([], [2, 1, 9, 10, 15]))).toEqual([2, 9, 1]);
  expect(reached(3, 4, 4, field([], [4, 6, 3, 10]))).toEqual([4, 6, 3]);
});
test("a skill for friends stays on our side", () => {
  expect(reached(4, 10, 15, field(), 8)).toEqual([10, 15]);
});
test("a row reaches over a place where nobody stood", () => {
  expect(reached(2, 2, 1, field([], [1, 2, 10]))).toEqual([1, 2]);
  expect(reached(2, 2, 2, field([], [1, 2, 10]))).toEqual([2, 1]);
  expect(reached(2, 2, 4, field([], [3, 4, 10]))).toEqual([4, 3]);
});
