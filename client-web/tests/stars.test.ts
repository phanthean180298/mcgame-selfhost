import { expect, test } from "vitest";
import { clock, flowersFor, gainsOf, needsOf, nextOf, qualityOdds, raisingOf, shardsFor, starsOf, totalOf, type StarData } from "../src/game/stars.ts";
import { goldFor, isOpen, lightsOf, mapOf, markOf, priceOfMore, refusalOf, reportOf, shareOf, timeLeft, withStatus, wonOn } from "../src/game/starMap.ts";

const data: StarData = { steps: [[[1, 1000, 0, 300, 80, 30], [2, 2000, 6, 37200, 85, 3720]]], signs: [], flowers: [], guides: [] };
const stars = starsOf({ 1: { tid: 1, level: 1, finishDate: 9000, addition: 1.5 }, 2: { tid: 0, level: 0, finishDate: -1, addition: 1 } });

test("the stars of the server become twelve, with a total and the one that is being raised", () => {
  expect([stars.length, totalOf(stars), raisingOf(stars), stars[1]!.ends]).toEqual([12, 1, 1, 0]);
  expect(gainsOf(stars, data)[0]).toEqual(["Giới hạn HP", "+1500"]);
});
test("the next step asks for stars, level and one kind of silver", () => {
  const next = nextOf(1, stars, data)!;
  expect(next[0]).toBe(2);
  expect(needsOf(next, stars, { level: 85, money: 0, moneyBind: 40000 }).map(({ met }) => met)).toEqual([false, true, true, true]);
  expect(nextOf(1, starsOf({ 1: { level: 2 } }), data)).toBeUndefined();
});
test("flowers and silver follow the tables of the original", () => {
  expect(qualityOdds(1, 1, 1)).toEqual({ chance: 1, money: 6000 });
  expect(qualityOdds(2, 2, 2).chance).toBeCloseTo(0.105);
  expect([flowersFor(1), flowersFor(2)]).toEqual([1, 22]);
  expect(shardsFor(600_001, 0)).toBe(3);
  expect(clock(90_061)).toBe("1 d 1 h 1 m 1 s");
});
test("the map counts marks, opens with the star, and sells fights up to ten", () => {
  const map = withStatus(mapOf({ d: { 1: { 1: 95, 2: 40, 3: 0 } }, s: { smax: 5, snum: 2 } }), { smax: 6 });
  expect([markOf(map, 1, 1), wonOn(map, 1), map.most, map.used]).toEqual([95, 2, 6, 2]);
  expect([isOpen(stars, 1, 2), isOpen(stars, 1, 3), isOpen(stars, 2, 1)]).toEqual([true, false, false]);
  expect([0, 30, 31, 61, 81, 91].map(lightsOf)).toEqual([0, 1, 2, 3, 4, 5]);
  expect([priceOfMore(5), priceOfMore(9), priceOfMore(10)]).toEqual([10, 50, undefined]);
  expect([refusalOf(-5, ""), refusalOf(-3, "An"), goldFor(180)]).toEqual(["Số lần khiêu chiến đã hết", "An trong nhóm chưa khiêu chiến cấp trước đó", 2]);
  expect([shareOf(0), shareOf(5), shareOf(12), goldFor(20)]).toEqual([0, 0.5, 1, 1]);
  expect([timeLeft(65), timeLeft(3600), timeLeft(-1)]).toEqual(["01:05", "1:00:00", "00:00"]);
});
test("only a fight in a palace has a report", () => {
  expect(reportOf(undefined)).toBeUndefined();
  expect(reportOf({ id: 3, level: 1, score: 88, time: 65000, die: 1 })).toEqual({ palace: 3, level: 1, mark: 88, seconds: 65, deaths: 1 });
});
