import { expect, test } from "vitest";
import type { Owned } from "../src/game/items.ts";
import { COOK, craftLevel, dishesOf, DOCTOR, makeDish, pilesFor, type Dish } from "../src/game/lifeSkill.ts";

const pile = (id: number, template: number, count: number, bound = false): Owned => ({ id, equipment: false, template, place: 2100 + id, count, color: 0, stars: 0, prefix: 0, bound, bonuses: [] });
const bag = (...all: readonly Owned[]) => new Map(all.map((one) => [one.id, one]));
const needs = [[10, 3], [11, 2]] as const;
const dish = (skill: number, level: number): Dish => [skill, "Món", level, 1, 0, needs];

test("the learned level counts for its own skill only", () => {
  expect([craftLevel(COOK, [{ id: 4977 }]), craftLevel(DOCTOR, [{ id: 4977 }]), craftLevel(COOK, [{ id: 4985 }]), craftLevel(DOCTOR, [{ id: 4986 }])]).toEqual([2, 0, 10, 1]);
});
test("recipes are listed by level, all or only the learned ones", () => {
  const all = [dish(1, 1), dish(2, 1), dish(3, 2)];
  expect([dishesOf(all, 1, false, []).length, dishesOf(all, 1, true, [{ id: 2 }]).map(([skill]) => skill)]).toEqual([2, [2]]);
});
test("free piles are taken only when nothing locked is needed", () => {
  expect(pilesFor(needs, bag(pile(1, 10, 3, true), pile(2, 10, 9), pile(3, 11, 2))).map((one) => one?.id)).toEqual([2, 3]);
  expect(pilesFor(needs, bag(pile(1, 10, 3, true), pile(2, 10, 9), pile(3, 11, 2, true))).map((one) => one?.id)).toEqual([1, 3]);
  expect(pilesFor(needs, bag(pile(1, 10, 2), pile(3, 11, 2))).map((one) => one?.id)).toEqual([undefined, 3]);
});
test("the call names the piles by place, then the recipe and the kind", async () => {
  const calls: unknown[][] = [];
  await makeDish({ askFor: (...all) => { calls.push(all); return Promise.resolve({}); } }, COOK, dish(5016, 1), [pile(7, 10, 3), pile(8, 11, 2)]);
  expect(calls).toEqual([["onUpdateLifeDex", "newCook", { 1: 7, 2: 8 }, 5016, 17]]);
});
