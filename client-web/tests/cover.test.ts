import { expect, test } from "vitest";
import { pieceOf } from "../src/world/cover.ts";

test("the piece of the ground holds the whole box in whole dots", () => {
  // Arrange
  const [box, share] = [[348.13, 144.33, 297, 379.33], 1.6] as const;

  // Act
  const { left, top, width, height } = pieceOf(box, share);

  // Assert
  expect([left, top, width, height].every(Number.isInteger)).toBe(true);
  expect(left).toBeLessThanOrEqual(348.13 * share);
  expect(top).toBeLessThanOrEqual(144.33 * share);
  expect(left + width).toBeGreaterThanOrEqual((348.13 + 297) * share);
  expect(top + height).toBeGreaterThanOrEqual((144.33 + 379.33) * share);
});

test("a box past the edge of the map keeps its place", () => {
  expect(pieceOf([-10, -4, 20, 8], 1)).toEqual({ left: -10, top: -4, width: 20, height: 8 });
});
