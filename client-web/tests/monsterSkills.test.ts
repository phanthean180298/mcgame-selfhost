import { expect, test } from "vitest";
import { classSkillEffect } from "../src/game/classSkills.ts";
import { EFFECTS, effectOf, looksOf, plainName } from "../src/game/effects.ts";
import { MONSTER } from "../src/game/monsterSkills.ts";

const shown = (name: string) => effectOf({}, name);
test("the listed skills of monsters show the pictures drawn for them", () => {
  expect(Object.keys(MONSTER).length).toBe(464);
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
/** The owner wants the skills of the baby rabbit left alone and those of the four sacred beasts like their old ones (31 Dec 2026). */
test("no skill of the baby rabbit or of the four sacred beasts shows a picture of the monsters", () => {
  const kept = ["Hào Quang May Mắn", "∮Hào Quang May Mắn∮", "Nhịp Đập Trái Tim", "Quyến Luyến Không Rời", "Thánh Quang Thanh Tẩy", "Kiên Bàn Tâm", "Tứ Phương Khiếp Đảm", "Thợ Săn Sát Thủ", "Hổ Khiếu Sơn Lâm", "Chiến Đấu Máu Lửa", "Sức Mạnh Phán Quyết", "Huyết Mạch Kỳ Lân"];
  expect(kept.filter((name) => plainName(name) in MONSTER)).toEqual([]);
  expect(effectOf({ "hào quang may mắn": "bless" }, "∮Hào Quang May Mắn∮")).toBe(EFFECTS.bless);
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
