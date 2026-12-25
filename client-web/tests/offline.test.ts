import { expect, test } from "vitest";
import { clockOf, dealOf, expPerHour, hoursOf, left, takeRest, WAYS } from "../src/game/offline.ts";
import { EXP_OF_LEVEL, silverOfLevel } from "../src/game/offlineTables.ts";
import type { Session } from "../src/game/session.ts";

test("the lists reach from level 1 to 160 as in the original", () => {
  expect(EXP_OF_LEVEL).toHaveLength(161);
  expect([EXP_OF_LEVEL[30], EXP_OF_LEVEL[120], EXP_OF_LEVEL[160]]).toEqual([61200, 663000, 5673160]);
  expect([1, 5, 6, 30, 31, 160].map(silverOfLevel)).toEqual([2380, 2380, 2783, 10780, 15551, 2758873]);
});
test("a free hour gives three tenths, and the dear ways give two and three times as much", () => {
  expect(WAYS.hero.map((way) => expPerHour(30, way))).toEqual([18360, 61200, 122400, 183600]);
  expect(WAYS.pet.map((way) => expPerHour(30, way))).toEqual([122400, 183600, 306000]);
});
test("a part of an hour is paid upwards", () => {
  expect(dealOf(30, WAYS.hero[1]!, 1.5)).toEqual({ exp: 91800, silver: 3234, gold: 0 });
  expect(dealOf(30, WAYS.hero[2]!, 1.55)).toEqual({ exp: 189720, silver: 0, gold: 16 });
});
test("the time away is shown in days, hours and minutes", () => {
  expect(clockOf(90061)).toEqual([1, 1, 1]);
  expect(hoursOf(5400)).toBe(1.5);
  expect(left(5400, 1)).toBe(1800);
  expect(left(5400, 1.51)).toBe(0);
});
test("only the good number of the server takes the time away", async () => {
  const session = (answer: number): Session => ({ offline: 7200, askNumber: () => Promise.resolve(answer) }) as unknown as Session;
  const good = session(2);
  await takeRest(good, "pet", 0, 1);
  expect(good.offline).toBe(3600);
  const poor = session(-3);
  await expect(takeRest(poor, "hero", 1, 1)).rejects.toThrow("Không đủ bạc!");
  expect(poor.offline).toBe(7200);
});
