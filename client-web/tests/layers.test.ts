/** How far a window can be moved. */
import { expect, test, vi } from "vitest";

vi.stubGlobal("addEventListener", () => undefined);
const { heldIn } = await import("../src/ui/layers.ts");
const [BOX, SCREEN] = [{ left: 400, right: 800, top: 100 }, { width: 1200, height: 800 }];

test("a small move stays as it is", () => { expect(heldIn(BOX, [30, -20], SCREEN)).toEqual([30, -20]); });
test("the title never leaves the screen", () => {
  expect(heldIn(BOX, [-5000, -5000], SCREEN)).toEqual([-740, -100]);
  expect(heldIn(BOX, [5000, 5000], SCREEN)).toEqual([740, 640]);
});
