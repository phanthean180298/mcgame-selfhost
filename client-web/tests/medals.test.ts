/** Medals, with answers as the server sends them. */
import { expect, test } from "vitest";
import { arranged, engravingsWith, freePlace, givenBy, medalsOf, nextOf, withNews, withWon, type MedalData, type MedalRow } from "../src/game/medals.ts";

const row = (name: string, level: number, place: number, family: number, joins: readonly number[] = []): MedalRow => [name, "", level, "", 0, place, 80, 10, 140, family, "Phòng vật lý", 55450, joins.length > 0 ? "%" : "", joins];
const data: MedalData = { guides: { play: "", pet: "", hero: "", breakUp: "", raise: "" }, rows: { 1: row("Lục Quân", 0, 1002, 1), 2: row("Lục Quân", 1, 1002, 1), 90: row("Bá Khí", 1, 1006, 0, [1, 12, 23, 34, 45]), 91: row("Khác", 1, 2006, 0, [1, 12, 23, 34, 45]) } };
const all = medalsOf({ medalExp: 300, medalBag: { 1: { i: 1, t: 1, n: 4 }, 3: { i: 3, t: 2, n: 1 }, 1002: { i: 1002, t: 2, n: 1 } }, petBuff: { t: 90 }, charBuff: { t: 0 } });

test("the first answer holds worn medals, the bag and the engravings", () => {
  expect(all.places.get(1002)).toEqual({ kind: 2, count: 1 });
  expect([all.exp, all.pet, all.hero, freePlace(all)]).toEqual([300, 90, 0, 2]);
});
test("taking a medal off empties its place and ends the engraving", () => {
  const after = withNews(all, { del: 1002, pa: {}, ba: { 2: { i: 2, t: 2, n: 1 } }, joinTid: 0, petJoinTid: 0, type: 2 });
  expect([after.places.has(1002), after.places.get(2)?.kind, after.pet, after.exp]).toEqual([false, 2, 0, 300]);
});
test("raising changes the experience and keeps the engraving", () => {
  const after = withNews(all, { medalExp: 160, ba: { 1: { i: 1, t: 1, n: 3 }, 2: { i: 2, t: 2, n: 1 } } });
  expect([after.exp, after.places.get(1)?.count, after.pet]).toEqual([160, 3, 90]);
});
test("a won medal and an arranged bag are taken over, an empty answer is not", () => {
  expect(withWon(all, { i: 5, t: 1, n: 2 }).places.get(5)).toEqual({ kind: 1, count: 2 });
  expect(arranged(all, { 1: { t: 2, n: 1 } }).places.size).toBe(1);
  expect(arranged(all, {})).toBe(all);
});
test("a medal knows its next level, what it gives and which engraving it helps", () => {
  expect(nextOf(data, 1)?.[2]).toBe(1);
  expect(nextOf(data, 2)).toBeUndefined();
  expect(nextOf(data, 90)).toBeUndefined();
  expect(givenBy(data.rows[1]!)).toBe("Phòng vật lý +554.5");
  expect(engravingsWith(data, data.rows[2]!)).toEqual(["Bá Khí"]);
});
