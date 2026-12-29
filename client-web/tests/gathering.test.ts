import { describe, expect, it } from "vitest";
import { isThirsty, outcomeOf, queryFor, spotWords, withTools, workOf, wornGlove, type GatherData } from "../src/game/gathering.ts";
import type { Owned } from "../src/game/items.ts";

const data: GatherData = { spots: { 1: 21, 2: 22, 3: 23, 4: 24 }, gloves: { 1124: [20, 60] }, rules: ["", ""] };
const thing = (template: number, place: number, equipment = true): Owned => ({ id: template, equipment, template, place, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [] });

describe("places that yield something", () => {
  it("asks each kind with its own call", () => {
    expect(["1", "2", "3", "4", "5"].map((npc) => queryFor(data, npc))).toEqual(["queryFishPool", "queryPlant", "queryHerb", "queryGather", undefined]);
  });
  it("writes what a pool and a material hold", () => {
    expect(spotWords("queryFishPool", { name: "Ao", level: 2, remain: 7 })).toEqual(["Ao", "Cấp: 2", "Còn: 7"]);
    expect(spotWords("queryGather", { name: "Sắt", level: 0, remain: 7 })).toEqual(["Sắt", "Còn: 7"]);
  });
  it("counts minutes until the harvest and seconds until a ripe crop withers", () => {
    const crop = { name: "Lúa", level: 1, remain: 3, total: 9, ownerName: "An", state: 2, timeLeft: 125_000 };
    expect(spotWords("queryPlant", crop)).toEqual(["{#8BC9FE|Lúa} của An", "Cấp: 1", "Sản lượng: 3 / 9", "Cách thời gian thu hoạch: 2 phút"]);
    expect(spotWords("queryPlant", { ...crop, state: 3, timeLeft: 59_900 }).at(-1)).toBe("Cách thời gian héo úa: 59 giây");
  });
  it("says nothing about an empty field", () => { expect(spotWords("queryPlant", null)).toEqual([]); });
});
describe("gathering with gloves", () => {
  it("reads the answers of the server", () => {
    expect(outcomeOf(12)).toEqual({ kind: "got", left: 12 });
    expect(outcomeOf("s")).toEqual({ kind: "got" });
    expect(outcomeOf("f")).toEqual({ kind: "failed" });
    expect(outcomeOf("em")).toEqual({ kind: "refused", words: "Nhắc nhở: MP không đủ!" });
  });
  it("finds only gloves that are worn", () => {
    const [worn, inBag, sword] = [thing(1124, 13), thing(1124, 2101), thing(5, 1)];
    expect(wornGlove(data, new Map([[1, inBag], [2, sword], [3, worn]]))).toBe(worn);
    expect(wornGlove(data, new Map([[1, inBag], [2, sword]]))).toBeUndefined();
  });
  it("takes seconds and levels from the server, for kits as well as gloves", () => {
    const named = withTools(data, { 1124: [15, 50], 2501: [25, 50], 9: "x" });
    expect(named.gloves).toEqual({ 1124: [15, 50], 2501: [25, 50] });
    expect(wornGlove(named, new Map([[2501, thing(2501, 13)]]))?.template).toBe(2501);
    expect(withTools(data, undefined).gloves).toEqual(data.gloves);
  });
  it("drinks below the chosen share", () => { expect([isThirsty(29, 100, 30), isThirsty(30, 100, 30), isThirsty(0, 0, 30)]).toEqual([true, false, false]); });
  it("knows the signs of work and leaves the other states alone", () => { expect([13, 26, 27, 28, 1, 3].map(workOf)).toEqual(["product", "fishing", "reaping", "herb", undefined, undefined]); });
});
