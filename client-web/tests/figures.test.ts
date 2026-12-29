import { expect, test } from "vitest";
import { original, pathOf } from "../tools/pack/names.ts";
import { ON_FOOT, readNewer, RIDING } from "../tools/pack/newer.ts";

const PLAYER = "2050080000001";
const FACINGS = 8;
const file = original(`resource/${pathOf(PLAYER)}_NEW.swf`);

test.skipIf(!file)("a player has every action of the original, as long as there", () => {
  const { parts, rate } = readNewer(file!, ON_FOOT);
  expect(rate).toBe(24);
  expect(Object.keys(parts)).toHaveLength(ON_FOOT.length * FACINGS);
  expect(ON_FOOT.map((action) => parts[`1-${action}`]![1])).toEqual([27, 8, 16, 10, 1, 7, 7, 12]);
});
test.skipIf(!file)("the ordinary run and ride take twice as long as the fast ones", () => {
  const { parts } = readNewer(file!, [...ON_FOOT, ...RIDING, 9]);
  expect(parts["1-2"]![1]).toBe(2 * parts["1-1"]![1]);
  expect(parts["1-10"]![1]).toBe(2 * parts["1-9"]![1]);
});
