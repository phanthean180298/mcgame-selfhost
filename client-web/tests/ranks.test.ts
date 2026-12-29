import { describe, expect, it } from "vitest";
import type { Value } from "../src/net/channel.ts";
import { cellOf, COUPLES, FLOORS_ALL, FLOORS_HERE, GUILDS, PLACES, RACE, rowsOf, spanWords } from "../src/game/ranks.ts";

describe("ranks", () => {
  it("has the ten tabs of the original", () => {
    expect(PLACES.map(({ name }) => name)).toEqual(["Ch.tích", "Cấp", "Tài sản", "Nhân khí", "Người yêu", "Đấu trường giác đấu", "Thành tựu", "Bang hội chiến", "Kiếp nạn Vô Ưu", "Ảo Cảnh Tầm Bảo"]);
    expect(PLACES.map(({ boards }) => boards.length)).toEqual([1, 1, 1, 3, 1, 2, 1, 1, 2, 1]);
  });
  it("tells a length of time without empty parts", () => expect([0, 59, 60, 3605, 7384].map(spanWords)).toEqual(["", "59s", "1m", "1h5s", "2h3m4s"]));
  it("reads both boards of the nine floors from one answer", () => {
    const answer: Value = [null, { type: 1, rankObj: { 1: { name: "B", rank: 2 }, 2: { name: "A", rank: 1 } } }, { type: 2, rankObj: { 1: { name: "C", totalSec: 10 }, 2: { name: "D", totalSec: 30 } } }];
    expect(rowsOf(FLOORS_HERE, answer).map(({ name }) => name)).toEqual(["A", "B"]);
    expect(rowsOf(FLOORS_ALL, answer).map(({ name }) => name)).toEqual(["D", "C"]);
  });
  it("reads people, guilds and couples", () => {
    expect(rowsOf("exp", { name: "exp", data: [{ name: "A" }] })).toEqual([{ name: "A" }]);
    expect(rowsOf(GUILDS, {})).toEqual([]);
    expect(cellOf(COUPLES, "type", { type: 2 }, 0)).toBe("Cao cấp");
    expect(cellOf(COUPLES, "time", { time: "2026-12-24 10:00" }, 0)).toBe("2026-12-24");
    expect(cellOf(RACE, "rank", {}, 4)).toBe("5");
    expect(cellOf(GUILDS, "totalTime", { totalTime: 65 }, 0)).toBe("1m5s");
  });
});
