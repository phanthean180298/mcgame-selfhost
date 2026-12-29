import { expect, test, vi } from "vitest";
import * as train from "../src/game/petTraining.ts";
import type { Pet } from "../src/game/pets.ts";
import type { Session } from "../src/game/session.ts";

const pet = (id: number, news: Pet = {}): Pet => ({ id, tid: 9, growRate: 1.5, state: 3, binded: 1, creatureData: { classId: 2, classIds: "2", aptStrength: "1000" }, ...news });

test("the chances are those of the server", () => {
  expect([train.starOdds(0), train.starOdds(7), train.starOdds(11), train.starOdds(12)]).toEqual([100, 30, 20, undefined]);
  expect([train.starOdds(2, true), train.starOdds(7, true), train.starOdds(11, true), train.starOdds(12, true)]).toEqual([100, 50, 35, undefined]);
  expect([train.fusionOdds(2, 9), train.fusionOdds(3, 0), train.fusionOdds(3, 9), train.fusionOdds(4, 9)]).toEqual([50, 30, 37, undefined]);
  expect([train.seniorOdds(2, 3), train.seniorOdds(2, 4), train.seniorOdds(2, 10), train.seniorOdds(3, 16), train.seniorOdds(1, 4)]).toEqual([undefined, 50, 100, 100, undefined]);
  expect([train.mostSenior(2), train.mostSenior(3), train.mostSenior(4), train.seniorPills(3, 5), train.seniorPills(2, 9)]).toEqual([10, 16, 0, 10, 1]);
});
test("only resting pets of the same kind and colour without gear are used up", () => {
  const all = [pet(1), pet(2), pet(3, { tid: 8 }), pet(4, { growRate: 1.7 }), pet(5, { state: 1 }), pet(6, { property: { equ3: 77 } }), pet(7, { state: 2 })];
  expect(train.partnersOf(all[0]!, all).map(({ id }) => id)).toEqual([2]);
});
test("a pet with gear or souls is alike, and tells what keeps it", () => {
  const [bare, dressed, souls] = [pet(2), pet(3, { property: { equ3: 77 } }), pet(4, { soulInfo: { data: { 1: { id: 9 } } } })];
  expect(train.alikeOf(pet(1), [bare, dressed, souls]).map(({ id }) => id)).toEqual([2, 3, 4]);
  expect(train.whyKept(bare)).toBeUndefined();
  expect(train.whyKept(dressed)).toContain("trang bị");
  expect(train.whyKept(souls)).toContain("Mệnh Hồn");
  expect(train.canBeUsedUp(souls)).toBe(false);
});
test("the page for points shows them all, and no stone is wasted", () => {
  expect(train.pointsOf(pet(1, { property: { finalStrength: 12, lastPoint: 5 } }))).toEqual([["Lực", 12], ["Xảo", 0], ["Nhẫn", 0], ["Trí", 0], ["Thần", 0], ["Điểm", 5]]);
  const [main, cost] = [pet(1, { growRate: 1.8 }), pet(2, { growRate: 2.3, creatureData: { classId: 2, classIds: "10" } })];
  expect([train.usefulStones(main, cost, 5), train.usefulStones(main, cost, 1)]).toEqual([2, 1]);
});
test("an illusion needs a locked main pet and two good ones", () => {
  const [main, cost] = [pet(1, { growRate: 1.8 }), pet(2, { growRate: 2.3, creatureData: { classId: 2, classIds: "10" } })];
  expect(train.illusionOdds(main, cost, 0)).toBe(60);
  expect(train.illusionOdds(main, cost, 5)).toBe(100);
  expect(train.illusionOdds(main, { ...cost, creatureData: { classId: 3 } }, 1)).toBe(32.5);
  expect(train.illusionOdds({ ...main, binded: 0 }, cost, 0)).toBeUndefined();
  expect([train.stoneFits(2325, main), train.stoneFits(2325, cost), train.stoneFits(2326, cost)]).toEqual([true, false, true]);
});
test("a new element costs a tenth of the money of the level", () => {
  expect([1, 5, 6, 40, 160].map(train.elementCost)).toEqual([238, 238, 278, 2214, 275887]);
});
test("a star changes the pet at once, and an empty answer is a refusal", async () => {
  const keepPet = vi.fn();
  const session = { keepPet, ask: () => Promise.resolve({ flag: true, starNum: 3, growRateAdd: 0.1 }) } as unknown as Session;
  expect(await train.addStar(session, pet(1), 5, 0)).toBe(true);
  expect(keepPet).toHaveBeenCalledWith(1, { upgradeNum: 3, growRateAdd: 0.1 });
  await expect(train.addStar({ keepPet, ask: () => Promise.resolve({}) } as unknown as Session, pet(1), 5, 0)).rejects.toThrow();
});
