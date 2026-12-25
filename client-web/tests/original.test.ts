/** Where the windows of the original stand on a screen. */
import { describe, expect, test, vi } from "vitest";

vi.stubGlobal("addEventListener", () => undefined);
const { placesFor } = await import("../src/ui/original.ts");
const [BAG, SHOP] = [{ width: 278, height: 510 }, { width: 460, height: 310 }];

describe("placesFor", () => {
  test("one window stands in the middle and is drawn at most 1.35 times as large", () => {
    const [bag] = placesFor([BAG], { width: 1600, height: 1000 });
    expect(bag!.zoom).toBe(1.35);
    expect((bag!.left + BAG.width / 2) * bag!.zoom).toBeCloseTo(800);
  });
  test("the big shop stands in the middle, with room for the explanation beside it", () => {
    const big = { width: 575, height: 405 };
    const [shop] = placesFor([big], { width: 1280, height: 760 });
    expect((shop!.left + big.width / 2) * shop!.zoom).toBeCloseTo(640);
    expect(shop!.left).toBeGreaterThanOrEqual(214);
  });
  test("two windows stand side by side where they stay readable", () => {
    const [shop, bag] = placesFor([SHOP, BAG], { width: 1100, height: 700 });
    expect(shop!.zoom).toBeGreaterThanOrEqual(1);
    expect(bag!.left).toBeGreaterThanOrEqual(shop!.left + SHOP.width);
  });
  test("on a phone every window fits the width by itself", () => {
    for (const [index, place] of placesFor([SHOP, BAG], { width: 390, height: 760 }).entries()) expect([SHOP, BAG][index]!.width * place.zoom).toBeLessThanOrEqual(390);
  });
});
