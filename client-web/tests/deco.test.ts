import { expect, test } from "vitest";
import { amountWords, bookOf, chipsOf, isLucky, makingOf, materialsFor, ownedIn, runesGive, runesOf, tryPrice, vesselLight, vesselPicture, vesselsOf, type DecoData } from "../src/game/deco.ts";
import { kindOf } from "../tools/pack/decoTable.ts";
import type { Owned } from "../src/game/items.ts";

const row = (prop: number, amount: number) => ["Phù Văn", 1, 2, 1, prop, amount, 10, 25, 2, "a.png"] as const;
const data = { runes: { 1: row(1, 187), 2: row(1, 13), 3: row(59, 150), 4: row(8, 25) }, pictures: { lights: ["l1", "l2", "l3", "l4", "l5"], vessels: [["v0", "v1", "v2", "v3", "v4", "v5"]] } } as unknown as DecoData;
test("owned shapes are read from every spelling of the server", () => {
  for (const flag of ["{r:[1,0],s:{5:1,7:0}}", '{"r":[1],"s":{"5":"1"}}', { r: [1], s: { 5: 1 } }]) expect([...ownedIn(flag)]).toEqual([5]);
  expect(ownedIn("{r:{},s:{}}").size).toBe(0);
  expect(ownedIn(undefined).size).toBe(0);
});
test("only the buff for vessels brings luck", () => {
  expect([isLucky(new Map([[1, { state: 3264 }]])), isLucky(new Map([[1, { state: 3263 }]])), isLucky(new Map())]).toEqual([true, false, false]);
});
test("vessels stand in the order of their places with all sixteen places for runes", () => {
  const [first, second] = vesselsOf({ 2: { position: "2", hid: "9", did: "5", isShow: "1", showLvl: "2", r3: "4", activeFlag: "{r:[],s:{5:1}}" }, 1: { position: "1", hid: "1" } });
  expect(first).toMatchObject({ position: 1, row: 1, shape: 0, isShown: false, look: 1 });
  expect(second).toMatchObject({ position: 2, shape: 5, isShown: true, look: 2 });
  expect(second!.runes).toHaveLength(16);
  expect(second!.runes[2]).toBe(4);
});
test("odd places count for the character and even ones for the pet, equal numbers together", () => {
  const vessel = vesselsOf({ 1: { r1: "1", r2: "3", r3: "2", r5: "4" } })[0]!;
  expect(runesGive(data, vessel, 0)).toEqual(["HP+200", "Chính xác+0.0025"]);
  expect(runesGive(data, vessel, 1)).toEqual([amountWords(59, 150)]);
  expect(amountWords(59, 150)).toBe("Miễn giảm sát thương VL+1.5%");
});
test("a vessel changes its picture every ten levels and shines from the tenth", () => {
  expect([0, 9, 10, 50].map((level) => vesselPicture(data, 1, level))).toEqual(["v0", "v0", "v1", "v5"]);
  expect([9, 10, 50].map((level) => vesselLight(data, level))).toEqual([undefined, "l1", "l5"]);
});
test("bags leave out empty places", () => {
  expect(runesOf({ chaBag: { 3: { r: 7, n: 2 }, 0: { r: 1, n: 1 }, 4: { r: 0, n: 0 } }, petBag: {}, upLvlHole: 12 })).toEqual({ bags: [[{ at: 0, id: 1, count: 1 }, { at: 3, id: 7, count: 2 }], []], anvil: 12 });
  expect(chipsOf({ 1: { chipId: "3", num: "10" } })).toEqual([{ at: 1, id: 3, count: 10 }]);
});
test("the book and the recipes can come as lists or by their numbers", () => {
  expect(bookOf({ kind: { 1: [1, 2], 2: { 5: 9 } } }).get(2)).toEqual(new Set([9]));
  expect(makingOf({ learnedRec: { 4: 4 }, skiLvl: 6, skiPt: 0 })).toEqual({ learned: new Set([4]), level: 6, points: 0 });
});
test("one more try costs more every few times and ends", () => { expect([0, 4, 5, 39, 40].map(tryPrice)).toEqual([20, 20, 30, 70, undefined]); });
test("materials need exactly the colour of the recipe", () => {
  const thing = (id: number, color: number, count: number): Owned => ({ id, template: 7, equipment: false, color, count, place: 2101 + id, bound: false }) as unknown as Owned;
  const found = materialsFor({ id: 1, level: 1, kind: 1, needs: [[7, 2, 2]] }, new Map([["1", thing(1, 3, 9)], ["2", thing(2, 2, 1)], ["3", thing(3, 2, 2)]]) as never);
  expect(found.map((one) => one?.id)).toEqual([3]);
});
test("a recipe names a group of treasures, where jewellery and books have changed places", () => { expect(["16-1-1", "16-1-3", "16-6-4", "16-2-11"].map(kindOf)).toEqual([1, 4, 3, 11]); });
