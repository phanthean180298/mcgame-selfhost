import { expect, test } from "vitest";
import type { Medicine } from "../src/game/aids.ts";
import type { Fighter, Skill } from "../src/game/battle.ts";
import { marksOf, nextBoss, type Handbook } from "../src/game/handbook.ts";
import { nextMedicine, nextSkill } from "../src/game/tactics.ts";

const fighter = (place: number, kind: Fighter["kind"], over: Partial<Fighter> = {}): Fighter => ({ place, kind, id: String(place), owner: "", hpMax: 100, mpMax: 100, ...over }) as Fighter;
const [hero, pet, foe] = [fighter(15, "hero"), fighter(10, "pet", { owner: "15" }), fighter(5, "creature")];
const all = [hero, pet, foe].map((about) => ({ about, alive: true }));
const skill = (id: number, target: number, mp = 0): Skill => ({ id, target, mp, sp: 0, level: 1, name: "", icon: "" });
const known = [skill(1, 4), skill(2, 4, 50), skill(3, 8)];
const field = (life: Readonly<Record<number, number>> = {}, mp = 100) => ({ all, guest: false, lifeOf: (place: number) => life[place] ?? 100, powerOf: () => ({ mp, sp: 0 }) });

test("skills follow one another and begin again", () => {
  const first = nextSkill([2, 1], 0, known, hero, field())!;
  const second = nextSkill([2, 1], first.next, known, hero, field())!;
  expect([first.skill.id, first.target, second.skill.id, second.next]).toEqual([2, 5, 1, 0]);
});
test("a skill without mana, or that was forgotten, is passed over", () => {
  expect(nextSkill([2, 9, 1], 0, known, hero, field({}, 10))?.skill.id).toBe(1);
  expect(nextSkill([2], 0, known, hero, field({}, 10))).toBeUndefined();
  expect(nextSkill([], 0, known, hero, field())).toBeUndefined();
});
test("a skill for friends goes to the weakest one", () => { expect(nextSkill([3], 0, known, hero, field({ 10: 30 }))?.target).toBe(10); });

const medicine = (template: number, life: number, mana: number, on: Medicine["on"] = "friend"): Medicine => ({ thing: { template }, life, mana, on }) as unknown as Medicine;
const bag = [medicine(1, 50, 0), medicine(2, 900, 0, "hero"), medicine(3, 0, 80), medicine(4, 999, 0, "fallen")];
test("medicine goes to the character first, then to the pet, then mana", () => {
  const drink = (life: Readonly<Record<number, number>>, mp = 100): readonly unknown[] => { const one = nextMedicine(bag, 0.5, hero, pet, field(life, mp)); return [one?.medicine.thing.template, one?.target]; };
  expect(drink({ 15: 40, 10: 10 })).toEqual([2, 15]);
  expect(drink({ 10: 10 })).toEqual([1, 10]);
  expect(drink({}, 10)).toEqual([3, 15]);
  expect(drink({})).toEqual([undefined, undefined]);
  expect(nextMedicine([], 0.5, hero, pet, field({ 15: 10 }))).toBeUndefined();
});

const book: Handbook = { bosses: [[1, 30, 0, "A"], [2, 40, 0, "B"], [3, 60, 0, "C"], [4, 45, 1, "D"], [5, -2, 1, "E"]] };
const marks = (used: number, each: Readonly<Record<string, object>> = {}) => marksOf({ total: 16, each: 2, data: { n: used, data: each } } as never);
test("the highest boss worth its reward comes first, as long as tries are left", () => {
  const next = (each = {}, used = 0, level = 50, skipped: readonly number[] = []): number | undefined => nextBoss(book, marks(used, each), false, level, new Set(skipped))?.[0];
  expect(next()).toBe(2);
  expect(next({ 2: { n: 2 } })).toBeUndefined();
  expect(next({ 2: { n: 2 } }, 0, 40)).toBe(1);
  expect(next({}, 16)).toBeUndefined();
  expect(next({}, 0, 50, [2])).toBeUndefined();
});
test("a strong boss has its fights of the day like the others", () => {
  const next = (n: number): number | undefined => nextBoss(book, marks(0, { 4: { n } }), true, 50, new Set())?.[0];
  expect([next(0), next(1), next(2)]).toEqual([4, 4, undefined]);
});
