/** The talents of pets, with answers as the server sends them. */
import { expect, test } from "vitest";
import { areAlike, bagOf, changeOf, energyOf, fits, gateOf, goldFor, isLeft, nextOf, shareOf, sumOf, talentsOf, withChange, withSet, type TalentData, type TalentRow } from "../src/game/petTalents.ts";

const row = (level: number, place: number, family: number, over: { price?: number; energy?: number; amount?: number } = {}): TalentRow => [`Ô ${place}`, "", level, "", 0, over.energy ?? 0, 50, place, over.price ?? 0, family, over.amount ? "HP" : "", over.amount ?? 0, ""];
const data: TalentData = {
  guides: ["", ""],
  order: ["HP", "MP"],
  rows: { 1: row(0, 10001, 1), 2: row(1, 10001, 1, { price: 480 }), 6: row(5, 10001, 1, { amount: 24000 }), 7: row(0, 10002, 7), 12: row(5, 10002, 7), 18: row(5, 10003, 13), 24: row(5, 10004, 19), 57: row(2, 10010, 55), 300: row(1, 10011, 300, { energy: 2 }), 301: row(2, 10011, 300, { energy: 100, amount: 1000 }), 302: row(3, 10011, 300), 500: row(2, 20011, 500) },
};
const all = talentsOf({ tal: { 10001: 6, 10002: 12, 10003: 18, 10004: 24, 10010: 57 }, inTal: { 10010: 301 }, b: { 1: { t: 300, n: 4 }, 3: { t: 301, n: 1 } } });

test("the next step stands under the next number, within one family", () => {
  expect(nextOf(data, 1)?.[8]).toBe(480);
  expect(nextOf(data, 6)).toBeUndefined();
  /** The server rounds up a hair above 32, so this is what it takes. */
  expect(goldFor(480)).toBe(33);
});
test("sockets open with the levels of their page", () => {
  expect(gateOf(data, all, 10010)).toEqual({ need: 20, has: 20 });
  expect(gateOf(data, all, 10011)).toEqual({ need: 35, has: 20 });
  expect(gateOf(data, all, 10001)).toBeUndefined();
});
test("a stone must not be better than its socket", () => {
  expect([300, 301, 302, 500].map((kind) => fits(data, all, 10010, kind))).toEqual([true, true, false, false]);
  expect(fits(data, all, 10011, 300)).toBe(false);
  expect([areAlike(data, 301, 500), areAlike(data, 301, 301)]).toEqual([false, true]);
});
test("energy gives its share", () => { expect([energyOf(data, all), shareOf(99), shareOf(100), shareOf(900)]).toEqual([100, 0, 2, 10]); });
test("the bag follows what the server tells", () => {
  const change = changeOf({ a: { 2: { tid: 302, ln: 1 } }, d: { 1: { ln: 2 }, 3: { ln: 0 } } })!;
  expect([...withChange(all.bag, change)]).toEqual([[1, { kind: 300, count: 2 }], [2, { kind: 302, count: 1 }]]);
  expect(changeOf(null)).toBeUndefined();
  expect(bagOf({ 1: { t: 5, n: 2 } }).get(1)).toEqual({ kind: 5, count: 2 });
  expect([isLeft(all.bag, [1, 1, 1], 1), isLeft(all.bag, [1, 1, 1, 1], 1)]).toEqual([true, false]);
});
test("a stone goes into a socket and comes out again", () => {
  const out = withSet(all, { bag: { a: { 3: { tid: 301, ln: 2 } }, d: {} }, pan: { a: {}, d: { 10010: 1 } } });
  expect([out.set.size, out.bag.get(3)?.count]).toEqual([0, 2]);
  expect(withSet(out, { bag: { a: {}, d: { 3: { ln: 1 } } }, pan: { a: { 10010: { tid: 301 } }, d: {} } }).set.get(10010)).toBe(301);
});

test("the summary adds places and stones and counts the share of the energy in", () => {
  expect(sumOf(data, all)).toEqual(["HP  +255"]);
});
