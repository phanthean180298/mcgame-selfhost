import { expect, test } from "vitest";
import { BY_NAME, effectOf, EFFECTS, kindOf, plainName } from "../src/game/effects.ts";

const skill = (name: string, type: number, element = -1, target = 4) => kindOf({ name, type, element, target });
test("ornaments around a name do not make another skill", () => {
  expect(plainName(" ∮Lôi Đình Thần Phạt∮")).toBe("lôi đình thần phạt");
  expect(plainName(" ㄨLôi Đình Thần Phạtㄨ")).toBe("lôi đình thần phạt");
  expect(plainName("Bảo Thạch*ㄨTàn Tâmㄨ")).toBe("tàn tâm");
  expect(plainName("★Phá Toái★")).toBe("phá toái");
});
test("the name decides before the element, and the element before the kind of blow", () => {
  expect(skill("∮Lôi Đình Thần Phạt∮", 1)).toBe("thunder");
  expect(skill("Viêm Bạo", 4, 6)).toBe("fire");
  expect(skill("Băng Trùy", 4, 5)).toBe("ice");
  expect(skill("Đại Địa Chi Nộ", 3, 4)).toBe("earth");
  expect(skill("Nguyên Tố Chú", 3, 6)).toBe("fire");
  expect(skill("Khai Linh", 1)).toBe("slash");
  expect(skill("Khai Linh", 3)).toBe("burst");
});
test("short words are found as whole words only", () => {
  expect(skill("Mang Can", 1)).toBe("slash");
});
test("help and harm look different", () => {
  expect(skill("Thần Chi Mệnh", 5, -1, 8)).toBe("heal");
  expect(skill("Hộ Thân Pháp", 6, -1, 8)).toBe("shield");
  expect(skill("Cuồng Nộ", 6, -1, 8)).toBe("rage");
  expect(skill("Minh Nguyệt", 6, -1, 8)).toBe("bless");
  expect(skill("Phục Sinh Thuật", 5, -1, 8)).toBe("revive");
  expect(skill("Thôi Miên Khúc", 6)).toBe("sleep");
  expect(skill("Mê Mị Chi Âm", 6)).toBe("daze");
  expect(skill("Suy Nhược", 6)).toBe("curse");
});
test("a correction by name wins over every rule", () => {
  expect(skill("★Khổng Tước Linh★", 2)).toBe("phoenix");
  for (const name of Object.keys(BY_NAME)) expect(plainName(name)).toBe(name);
});
test("a rush without an element is an impact", () => {
  expect(skill("Dã Man Xung Kích", 1)).toBe("impact");
});
test("a name leads to its picture, an unknown one to none", () => {
  expect(effectOf({ "viêm bạo": "fire" }, "Viêm Bạo!")).toBe(EFFECTS.fire);
  expect(effectOf({}, "Viêm Bạo")).toBeUndefined();
});
test("the birth skills of the divine pets have pictures of their own, in every degree of the skill", () => {
  for (const name of ["Huyết Cuồng Loạn", "∮Huyết Cuồng Loạn∮", "ㄨHuyết Cuồng Loạnㄨ", "Bảo Thạch*Huyết Cuồng Loạnㄨ"]) expect(skill(name, 1)).toBe("naga");
  expect(EFFECTS.naga.look).toBe("2080130900001");
  /** The tables of the game write this one in two ways. */
  for (const name of ["∮Khoá Linh Hồn∮", "ㄨKhóa Linh Hồnㄨ"]) expect(skill(name, 6)).toBe("soulLock");
  expect(skill("Nhịp Đập Trái Tim", 4)).toBe("heartbeat");
  expect(skill("Hào Quang May Mắn", 6, -1, 8)).toBe("clover");
  expect(skill("Duy Trì Tín Ngưỡng", 6, -1, 8)).toBe("faith");
  expect(skill("ㄨNăng Lượng Oanh Tạcㄨ", 4)).toBe("crows");
});
