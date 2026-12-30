import { expect, test } from "vitest";
import type { Medicine } from "../src/game/aids.ts";
import { deedFor, planOf, savedItem, savedSkill } from "../src/game/autoFight.ts";
import type { Fighter, Skill } from "../src/game/battle.ts";

const fighter = (place: number, kind: Fighter["kind"], over: Partial<Fighter> = {}): Fighter => ({ place, kind, id: String(place), owner: "", hpMax: 100, mpMax: 100, ...over }) as Fighter;
const [hero, pet, mate, foe] = [fighter(15, "hero"), fighter(10, "pet", { owner: "15" }), fighter(16, "hero"), fighter(5, "creature")];
const all = [hero, pet, mate, foe].map((about) => ({ about, alive: true }));
const skill = (id: number, target: number, mp = 0): Skill => ({ id, target, mp, sp: 0, level: 1, name: "", icon: "" });
const skills = [skill(1, 4), skill(2, 8), skill(3, 4, 50), skill(4, 1)];
const medicines = [{ thing: { id: 70, template: 7 }, life: 5, mana: 0, on: "friend" }, { thing: { id: 80, template: 8 }, life: 5, mana: 0, on: "hero" }] as unknown as readonly Medicine[];
const means = (life: Readonly<Record<number, number>> = {}, mp = 100) => ({ skills, medicines, random: () => 0, field: { all, guest: false, lifeOf: (place: number) => life[place] ?? 100, powerOf: () => ({ mp, sp: 0 }) } });
const plan = (settings: Readonly<Record<string, number>>, row: "hero" | "pet" = "hero", guards = false) => planOf({ p2: 50, p3: 50, p4: 50, p5: 50, p6: 50, p7: 50, p8: 50, p9: 50, ...settings }, row, guards);

test("nothing chosen is a plain blow, a chosen skill is used in every turn", () => {
  expect(deedFor(plan({}), hero, means())).toEqual({ kind: "strike" });
  expect(deedFor(plan({ bs7: 1 }), hero, means())).toMatchObject({ kind: "skill", target: 5 });
  expect(deedFor(plan({ bs7: 3 }), hero, means({}, 10))).toEqual({ kind: "strike", lack: "mp" });
  expect(deedFor(plan({ bs7: 1 }, "hero", true), hero, means())).toEqual({ kind: "guard" });
});
test("own life comes first, then mana, players and pets of the group", () => {
  const settings = { bs1: 7, bt1: 29, bs9: 7, bs3: 2, bt3: 52, bs5: 7, bt5: 29, bs7: 1 };
  expect(deedFor(plan(settings), hero, means({ 15: 40, 16: 10 }))).toEqual({ kind: "item", thing: 70, target: 15 });
  expect(deedFor(plan(settings), hero, means({ 16: 10 }, 10))).toEqual({ kind: "item", thing: 70, target: 15 });
  expect(deedFor(plan(settings), hero, means({ 16: 10, 10: 10 }))).toMatchObject({ kind: "skill", skill: { id: 2 }, target: 16 });
  expect(deedFor(plan(settings), hero, means({ 10: 10 }))).toEqual({ kind: "item", thing: 70, target: 10 });
  expect(deedFor(plan(settings), hero, means({ 15: 50 }))).toMatchObject({ kind: "skill", skill: { id: 1 } });
});
test("what cannot help is passed over", () => {
  expect(deedFor(plan({ bs5: 8, bt5: 29 }), hero, means({ 10: 10 }))).toEqual({ kind: "strike" });
  expect(deedFor(plan({ bs3: 99, bt3: 52 }), hero, means({ 16: 10 }))).toEqual({ kind: "strike" });
  expect(deedFor(plan({ bs1: 99, bt1: 29 }), hero, means({ 15: 10 }))).toEqual({ kind: "strike" });
});
test("the pet has places of its own", () => {
  expect(deedFor(plan({ bs2: 7, bt2: 29, bs1: 8 }, "pet"), pet, means({ 10: 10 }))).toEqual({ kind: "item", thing: 70, target: 10 });
  expect(savedItem("pet", "life", 7)).toEqual({ bt2: 29, bs2: 7 });
  expect(savedItem("hero", "mana", 7)).toEqual({ bs9: 7 });
  expect(savedSkill("hero", "blow", 1)).toEqual({ bt7: 52, bs7: 1 });
});
const knowing = (...more: readonly Skill[]) => ({ ...means(), skills: more });
test("mana and life are looked at for the skill of the turn, a share of the most or a number", () => {
  const costs = (mp: number, hp: number, has: Parameters<typeof means>) => deedFor(plan({ bs7: 9 }), hero, { ...means(...has), skills: [{ ...skill(9, 4, mp), hp }] });
  expect(costs(0.5, 0, [{}, 50])).toMatchObject({ kind: "skill" });
  expect(costs(0.6, 0, [{}, 50])).toEqual({ kind: "strike", lack: "mp" });
  expect(costs(0, 0.5, [{ 15: 40 }])).toEqual({ kind: "strike", lack: "hp" });
  expect(costs(60, 50, [{ 15: 40 }, 50])).toEqual({ kind: "strike", lack: "both" });
});
test("a missing SP and the mana of a care are left to the server", () => {
  expect(deedFor(plan({ bs7: 9 }), hero, knowing({ ...skill(9, 4), sp: 50 }))).toMatchObject({ kind: "skill", target: 5 });
  expect(deedFor(plan({ bs1: 9, bt1: 52, bs7: 1 }), hero, { ...means({ 15: 10 }, 0), skills: [skill(9, 8, 50)] })).toMatchObject({ kind: "skill", target: 15 });
});
test("whom a skill goes to: an enemy, a mate for a guarding skill, the front for a blow by hand", () => {
  const back = [hero, pet, mate, fighter(0, "creature"), foe].map((about) => ({ about, alive: true }));
  const from = (actor: Fighter, over: Partial<Skill>) => deedFor(plan({ bs7: 9, bs8: 9 }, actor.kind === "pet" ? "pet" : "hero"), actor, { ...means(), skills: [{ ...skill(9, 4), ...over }], field: { ...means().field, all: back } });
  expect(from(pet, {})).toMatchObject({ target: 0 });
  expect(from(pet, { close: true })).toMatchObject({ target: 5 });
  expect(from(hero, { close: true })).toMatchObject({ target: 0 });
  expect(from(hero, { type: 10, target: 8 })).toMatchObject({ target: 15 });
});
test("a care with a skill against enemies strikes one, and a skill for the own pet leaves other pets alone", () => {
  expect(deedFor(plan({ bs1: 1, bt1: 52 }), hero, means({ 15: 10 }))).toMatchObject({ kind: "skill", target: 5 });
  const other = fighter(11, "pet", { owner: "16" });
  const settings = plan({ bs5: 9, bt5: 52 });
  const look = (life: Readonly<Record<number, number>>) => deedFor(settings, hero, { ...means(life), skills: [skill(9, 3)], field: { ...means(life).field, all: [...all, { about: other, alive: true }] } });
  expect(look({ 11: 10 })).toEqual({ kind: "strike" });
  expect(look({ 11: 10, 10: 10 })).toMatchObject({ kind: "skill", target: 10 });
});
