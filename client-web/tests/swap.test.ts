import { expect, test } from "vitest";
import { GEMS, STONES, swapsFor } from "../src/game/swap.ts";

test("a gem only becomes another gem of its quality", () => {
  expect(swapsFor(GEMS, 57)).toEqual([55, 56, 58, 59]);
  expect(swapsFor(GEMS, 64)).toEqual([60, 61, 62, 63]);
  expect(swapsFor(GEMS, 50)).toEqual([]);
});
test("the twelve star stones keep their places", () => {
  expect(swapsFor(STONES, 3320)).toHaveLength(12);
  expect(STONES.places.at(-1)).toEqual([193, 263]);
});
