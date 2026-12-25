import { expect, test } from "vitest";
import { fareFor, landOf, LANDS, SPOTS } from "../src/game/world.ts";

const NOW = 1000;
const scroll = (template: number, until?: number) => ({ template, equipment: false, ...(until === undefined ? {} : { until }) });

test("every place stands once, inside the picture of its land", () => {
  expect(new Set(SPOTS.map(({ map }) => map)).size).toBe(SPOTS.length);
  for (const { x, y, land } of SPOTS) {
    expect(Math.min(x, y)).toBeGreaterThan(0);
    expect(Math.max(x, y)).toBeLessThan(100);
    expect(LANDS[land - 1]).toBeDefined();
  }
});
test("the window opens on the land of the player, and on the first one from a map without a place", () => {
  expect(landOf(71)).toBe(2);
  expect(landOf(9999)).toBe(1);
});
test("a scroll that is still good carries for nothing, an old one does not", () => {
  expect(fareFor([scroll(1036), scroll(1515, NOW + 1)], false, NOW, "K.phiếu").asks).toBe(false);
  expect(fareFor([scroll(1515, NOW)], false, NOW, "K.phiếu")).toEqual({ asks: true, words: "Bạn không có Tiêu Diêu Phù, sẽ tốn 3 K.phiếu." });
});
test("only a journey for gold asks first", () => {
  expect(fareFor([scroll(1036)], false, NOW, "Vcoin").asks).toBe(false);
  expect(fareFor([scroll(2947)], true, NOW, "Vcoin").asks).toBe(false);
  expect(fareFor([scroll(1036)], true, NOW, "Vcoin").asks).toBe(true);
});
test("a plain scroll goes before the one for groups, and never carries a group", () => {
  expect(fareFor([scroll(2947), scroll(1036)], false, NOW, "Vcoin").words).toBe("Tốn 1 Tiêu Diêu Phù.");
  expect(fareFor([scroll(2947), scroll(1036)], true, NOW, "Vcoin").words).toBe("Tốn 1 Tiêu Diêu Phù Cao Cấp.");
  expect(fareFor([scroll(1036), scroll(1515, NOW + 1)], true, NOW, "Vcoin").words).toContain("5 Vcoin");
});
test("equipment with the same number is no scroll", () => {
  expect(fareFor([{ ...scroll(1036), equipment: true }], false, NOW, "Vcoin").words).toContain("3 Vcoin");
});
