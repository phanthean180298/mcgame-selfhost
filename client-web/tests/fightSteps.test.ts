import { describe, expect, it } from "vitest";
import { lowerLevel, missed, spreads, walksUp, type Deed, type Skill } from "../src/game/battle.ts";
import { medicineEffect } from "../src/game/effects.ts";

const deed = (more: Partial<Deed>): Deed => ({ from: 10, to: 0, act: 3, delay: 0, source: {}, target: {}, arrivals: [], words: "", ...more });
const HIT = deed({ from: 0, to: 10, act: 5, source: { hHp: 20 } });

describe("a miss, which the server tells only by leaving everything out", () => {
  it("is a blow at an enemy without a loss of life", () => {
    expect(missed(deed({ target: { attackEff: 1 } }), [], false, false)).toBe(true);
    expect(missed(deed({ act: 7, source: { skill: "Hỏa Cầu" } }), [], false, false)).toBe(true);
  });
  it("is not a blow that took life, a throw for a pet, help for one's own side, or a blow at nobody", () => {
    expect(missed(deed({ target: { hHp: 5 } }), [], false, false)).toBe(false);
    expect(missed(deed({ act: 7 }), [], false, false)).toBe(false);
    expect(missed(deed({ act: 7, to: 15, source: { skill: "Trị Liệu" } }), [], false, false)).toBe(false);
    expect(missed(deed({ to: -1 }), [], false, false)).toBe(false);
  });
  it("is not a state that did not take, such as Mê Tâm on a boss", () => {
    expect(missed(deed({ from: 15, act: 7, source: { skill: "Mê Tâm", noBlow: true } }), [], false, true)).toBe(false);
  });
  it("is told once when the server already lets the target step aside", () => {
    expect(missed(deed({}), [deed({}), deed({ from: 0, to: 10, act: 10140 })], false, false)).toBe(false);
  });
});
describe("a skill on several", () => {
  const cast = deed({ act: 7, source: { skill: "Hỏa Cầu" } });
  it("shows its picture with the blows, not with the cast", () => {
    expect(spreads(cast, [[HIT]])).toBe(true);
    expect(spreads(cast, [[deed({ act: 11500, source: { bullet: 3 } })], [HIT]])).toBe(true);
  });
  it("is none when nobody is hit by it", () => {
    expect(spreads(cast, [])).toBe(false);
    expect(spreads(cast, [[deed({ from: 0, to: 11, act: 5, source: { hHp: 1 } })]])).toBe(false);
  });
});
describe("a skill of the close kind on several", () => {
  const cast = deed({ source: { skill: "Xung Kích", near: true } });
  it("is struck beside the first of them", () => {
    expect(walksUp(cast, [[HIT]])).toBe(true);
    expect(walksUp(deed({ source: { skill: "Hoành Tảo Thiên Quân" } }), [[HIT]], true)).toBe(true);
  });
  it("is not walked by a skill from afar, or by a blow whose way the server tells", () => {
    expect(walksUp(deed({ act: 7, source: { skill: "Hỏa Cầu" } }), [[HIT]])).toBe(false);
    expect(walksUp(deed({ target: { hHp: 5 } }), [])).toBe(false);
  });
});
it("medicine shows what it does", () => {
  expect(medicineEffect({ rHp: 100 })).toBeDefined();
  expect(medicineEffect({})).toBeUndefined();
});

describe("a learned skill at a lower level, as in the original", () => {
  const own: Skill = { id: 1798, name: "Phi Vũ", icon: "a.png", target: 4, mp: 300, sp: 0, level: 10 };
  const row = { name: "Phi Vũ", target: 4, mp: 200, sp: 0 };
  it("has the number and the cost of that level", () => {
    expect(lowerLevel([own], 1796, row)).toEqual({ ...own, id: 1796, mp: 200, level: 8 });
  });
  it("is refused above the learned level, for another skill, and when nothing is known of it", () => {
    expect(lowerLevel([own], 1799, row)).toBeUndefined();
    expect(lowerLevel([own], 1788, row)).toBeUndefined();
    expect(lowerLevel([own], 1796, { ...row, name: "Vẫn Thạch" })).toBeUndefined();
    expect(lowerLevel([own], 1796, undefined)).toBeUndefined();
  });
});
