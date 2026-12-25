import { describe, expect, it } from "vitest";
import { sumOfItems, sumOfStocks, type FurnaceData } from "../src/game/furnace.ts";
import { roomsOf, tierWords } from "../src/game/ghostRooms.ts";
import type { Owned } from "../src/game/items.ts";
import { bestOf, isOpen, starsOf, trialsOf, weekOf } from "../src/game/trials.ts";

describe("land of trials", () => {
  const now = trialsOf({ m: 5, n: 2, kt: { 1: "11|21|1", 2: "11|14|1" }, sc: { 1: 80, 2: 2 }, a: { 1: 1 }, at: "11|14|1" });
  it("opens a floor after the one before was won", () => expect([0, 1, 2, 3].map((floor) => isOpen(now, floor))).toEqual([true, true, true, false]));
  it("counts tries and stars", () => expect([now.left, now.stars, now.firstTaken]).toEqual([3, [3, 1, 0, 0, 0], [true, false, false, false, false]]));
  it("gives stars at the limits of the original", () => expect([1, 2, 50, 51, 65, 66].map(starsOf)).toEqual([0, 1, 1, 2, 2, 3]));
  it("writes the Monday of Viet Nam as the server does", () => {
    expect(weekOf(Date.UTC(2026, 11, 26, 3))).toBe("11|21|1");
    expect(weekOf(Date.UTC(2026, 11, 20, 18))).toBe("11|21|1");
    expect(weekOf(Date.UTC(2026, 11, 20, 16))).toBe("11|14|1");
  });
  it("takes the best floor of this week only", () => expect([bestOf(now, "11|21|1"), bestOf(now, "11|28|1")]).toEqual([1, 0]));
});

describe("furnace", () => {
  const data = { items: { "3315/1": 20 }, stocks: [{ key: "pvePoint", name: "", type: 3, value: 6 }], steps: [], names: {}, rules: ["", "", ""] } as const satisfies FurnaceData;
  const thing = (template: number, color: number, count: number, equipment = false): Owned => ({ template, color, count, equipment }) as Owned;
  it("counts the whole pile and nothing that does not melt", () => expect(sumOfItems([thing(3315, 1, 5), thing(3315, 0, 5), thing(3315, 1, 5, true)], data)).toBe(100));
  it("counts other stocks", () => expect(sumOfStocks({ 3: 7, 4: 100 }, data)).toBe(42));
});

describe("rooms of the ghosts", () => {
  const guest = (name: string, st: number, ab = 0): Record<string, string | number> => ({ cid: "1", name, iconCode: 5, st, ab });
  it("puts guests in their rooms and keeps the player out of the hall list", () => {
    const rooms = roomsOf({ now: 5000, lev: 1, nmldata: guest("Tôi", 1000), pubdata: { flagat: 1, plist: { 1: guest("Tôi", 1000), 2: guest("Bạn", 1000) }, plistadv: { 2: guest("Ai", 2000, 1), 3: guest("Kia", 2000) } } }, 9000);
    expect(rooms.rooms.map(({ seat }) => seat)).toEqual(["free", "takeable", "busy", "free", "free"]);
    expect(rooms.hall.map(({ name }) => name)).toEqual(["Bạn"]);
    expect(rooms.mine?.since).toBe(5000);
    expect(tierWords(rooms)).toBe("Phòng tu luyện tầng 100~199");
  });
  it("is closed when the server has no answer", () => expect(roomsOf(null, 1).isOpen).toBe(false));
});
