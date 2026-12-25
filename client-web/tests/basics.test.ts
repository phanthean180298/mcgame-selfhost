import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { bestLine } from "../src/game/session.ts";
import { md5 } from "../src/net/md5.ts";
import { sheetOf } from "../src/world/look.ts";
import { facing, Ground } from "../src/world/ground.ts";
import { layOut } from "../tools/pack/sheet.ts";
import { pathOf } from "../tools/pack/names.ts";

function ground(width: number, height: number, blocked: (x: number, y: number) => boolean): Ground {
  const bits = new Uint8Array(Math.ceil((width * height) / 8));
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (!blocked(x, y)) bits[(y * width + x) >> 3]! |= 1 << ((y * width + x) & 7);
  return new Ground(bits, width, width, height);
}

test("md5 gives the same text as the system for lengths around a block edge", () => {
  for (const length of [0, 1, 54, 55, 56, 63, 64, 65, 200]) {
    const text = "ă".repeat(length % 7) + "a".repeat(length);
    expect(md5(text)).toBe(createHash("md5").update(text).digest("hex"));
  }
});
test("a picture number leads to the same file in the game and in the packer", () => {
  for (const code of ["2050070000005", "2060090100002", "2020040000001", "2060100000004"]) expect(`${sheetOf(code)}.swf`).toBe(pathOf(code));
  expect(sheetOf("-2")).toBeUndefined();
});
test("the quiet open line is chosen, never guild, auction or full ones", () => {
  const line = { clients: 0, max: 10, status: 10, auction: false, guild: false };
  expect(bestLine([{ ...line, id: 0, clients: 3 }, { ...line, id: 1, guild: true }, { ...line, id: 2, auction: true }, { ...line, id: 3, clients: 1 }, { ...line, id: 4, max: 0 }])?.id).toBe(3);
  expect(bestLine([{ ...line, id: 1, guild: true }])).toBeUndefined();
});
test("directions follow the original numbers", () => {
  const all = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
  expect(all.map(([x, y]) => facing(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(facing(0, 0, 5)).toBe(5);
});
describe("routes", () => {
  const wall = ground(400, 300, (x, y) => x >= 190 && x < 210 && y < 240);
  test("open ground gives one straight line", () => expect(wall.route([20, 20], [150, 90])).toEqual([[150, 90]]));
  test("a wall is walked around and never through", () => {
    const route = wall.route([50, 50], [350, 50]);
    expect(route.at(-1)).toEqual([350, 50]);
    [[50, 50] as const, ...route].reduce((from, to) => { expect(wall.clear(from, to)).toBe(true); return to; });
  });
  test("a blocked goal leads near to it", () => {
    const [x, y] = wall.route([50, 50], [200, 100]).at(-1)!;
    expect(wall.free(x, y)).toBe(true);
    expect(Math.hypot(x - 200, y - 100)).toBeLessThan(30);
  });
  test("a closed room gives an answer inside the room", () => {
    const room = ground(300, 300, (x, y) => Math.abs(Math.max(Math.abs(x - 150), Math.abs(y - 150)) - 60) < 8);
    for (const [x, y] of room.route([150, 150], [290, 290])) expect(Math.max(Math.abs(x - 150), Math.abs(y - 150))).toBeLessThan(60);
  });
});
test("packed pictures never overlap and stay on their sheet", () => {
  const sizes = Array.from({ length: 80 }, (_, index) => ({ width: 20 + ((index * 37) % 190), height: 15 + ((index * 53) % 230) }));
  const { spots, pages } = layOut(sizes, 512);
  sizes.forEach((size, one) => {
    const a = spots[one]!;
    expect(a.x + size.width).toBeLessThanOrEqual(pages[a.page]![0]);
    expect(a.y + size.height).toBeLessThanOrEqual(pages[a.page]![1]);
    sizes.slice(one + 1).forEach((other, rest) => {
      const b = spots[one + 1 + rest]!;
      expect(a.page !== b.page || a.x + size.width <= b.x || b.x + other.width <= a.x || a.y + size.height <= b.y || b.y + other.height <= a.y).toBe(true);
    });
  });
});
