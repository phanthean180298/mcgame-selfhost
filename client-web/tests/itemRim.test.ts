/** Which places wear the colour of the thing inside, as in Slot.as of the original. */
import { expect, test } from "vitest";
import { hasRim } from "../src/ui/itemView.ts";

const owned = (template: number, equipment = false) => ({ id: 5, equipment, template });

test("equipment, materials, runes and feathers have a coloured rim", () => {
  expect(hasRim(owned(1, true), 100)).toBe(true);
  for (const type of [503, 600, 612, 1401, 1404]) expect(hasRim(owned(1), type)).toBe(true);
});
test("other things have none, but for the named ones", () => {
  for (const type of [500, 506, 551, 1400]) expect(hasRim(owned(1), type)).toBe(false);
  expect([3848, 3849, 3859, 3860].map((template) => hasRim(owned(template), 550))).toEqual([false, true, true, false]);
});
test("a thing that is only shown has no rim", () => {
  expect(hasRim({ id: 0, equipment: true, template: 1 }, 100)).toBe(false);
});
