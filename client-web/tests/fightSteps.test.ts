import { describe, expect, it } from "vitest";
import { missed, spreads, type Deed } from "../src/game/battle.ts";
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
it("medicine shows what it does", () => {
  expect(medicineEffect({ rHp: 100 })).toBeDefined();
  expect(medicineEffect({})).toBeUndefined();
});
