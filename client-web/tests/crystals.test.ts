import { expect, test } from "vitest";
import { gain, poolsOf, roomIn } from "../src/game/crystals.ts";

const about = { name: "HP", picture: "", cost: 10, steps: [[100, 20, 12_000], [200, 0, 24_000]] as const };
test("reads the pools by their number and leaves the missing ones shut", () => {
  const [first, second] = poolsOf({ 0: { a: 1, lv: 1, l: 30, s: 20 } }, 2);
  expect(first).toEqual({ isOpen: true, level: 1, lasting: 30, weekly: 20 });
  expect(second!.isOpen).toBe(false);
});
test("counts the gain and the room of the level", () => {
  const pool = { isOpen: true, level: 1, lasting: 30, weekly: 20 };
  expect(gain(50, pool, about)).toBe("6000.0000");
  expect(roomIn(pool, about)).toBe(150);
});
