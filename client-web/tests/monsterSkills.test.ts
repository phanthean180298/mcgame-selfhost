import { expect, test } from "vitest";
import { classSkillEffect } from "../src/game/classSkills.ts";
import { EFFECTS, effectOf, looksOf, plainName } from "../src/game/effects.ts";
import { MONSTER } from "../src/game/monsterSkills.ts";

const shown = (name: string) => effectOf({}, name);
test("the listed skills of monsters show the pictures drawn for them", () => {
  expect(Object.keys(MONSTER).length).toBe(465);
  for (const [name, effect] of Object.entries(MONSTER)) {
    expect(plainName(name), name).toBe(name);
    for (const look of looksOf(effect)) expect(look, name).toMatch(/^2080130980\d{3}$/);
  }
  expect(shown("Địa Ngục Kiếm")).toBe(MONSTER["địa ngục kiếm"]);
  expect(shown("Sinh Tử Có Nhau♂")).toBe(MONSTER["sinh tử có nhau"]);
});
test("a skill that a class or a divine pet has keeps the picture of that one", () => {
  expect(Object.keys(MONSTER).filter((name) => [0, 1, 2, 3, 4, 5, 6].some((element) => classSkillEffect(name, element) ?? classSkillEffect(name, element, true)))).toEqual([]);
});
test("only the pictures changed: nobody strikes round itself, nobody hurries through a chain, and only the ball flies", () => {
  const all = Object.entries(MONSTER);
  expect(all.filter(([, { around, beat, wide, own }]) => around || beat !== undefined || wide || own)).toEqual([]);
  expect(all.filter(([, { bullet }]) => bullet).map(([name]) => name)).toEqual(["triệu tinh cầu"]);
});
test("skills of several blows change the picture from blow to blow, those of one blow do not", () => {
  expect(MONSTER["phẫn nộ điệp vũ"]?.blows).toHaveLength(5);
  expect(new Set(MONSTER["tà ác kích"]?.blows).size).toBe(3);
  expect(MONSTER["liệt trảm"]?.blows).toBeUndefined();
});
test("the kinds of the original stay as they were", () => { expect(Object.keys(EFFECTS)).toHaveLength(35); });
