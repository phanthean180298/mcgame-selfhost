import { describe, expect, it } from "vitest";
import { ROUND, seamlessNoise } from "../src/world/cloud.ts";

const SIZE = 64;
const dice = (): (() => number) => { let seed = 11; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; };

describe("the noise that stirs the clouds", () => {
  const noise = seamlessNoise(SIZE, dice());
  const at = (x: number, y: number): number => noise[(y % SIZE) * SIZE + (x % SIZE)]!;
  const jump = (x: number, y: number, right: number, down: number): number => Math.abs(at(x, y) - at(x + right, y + down));
  const dots = Array.from({ length: SIZE }, (_, i) => i);
  it("stays between nothing and all", () => expect(noise.every((value) => value >= 0 && value <= 1)).toBe(true));
  it("has no seam where it repeats", () => {
    const inside = Math.max(...dots.slice(0, -1).flatMap((x) => dots.map((y) => jump(x, y, 1, 0))));
    expect(Math.max(...dots.map((y) => jump(SIZE - 1, y, 1, 0)))).toBeLessThanOrEqual(inside);
    expect(Math.max(...dots.map((x) => jump(x, SIZE - 1, 0, 1)))).toBeLessThanOrEqual(inside * 1.5);
  });
  it("comes back to its start after a round", () => {
    for (const speed of [0.012, 0.004, 0.009, 0.016]) expect(speed * ROUND).toBeCloseTo(Math.round(speed * ROUND), 9);
  });
});
