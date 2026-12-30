import { expect, test } from "vitest";
import { CLASS_SKILL_LOOKS } from "../src/game/classSkills.ts";
import { BY_NAME, effectOf, EFFECTS, kindOf, plainName } from "../src/game/effects.ts";
import { isAdded } from "../tools/pack/effect.ts";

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
test("the birth skills of the divine pets show the pictures of the original, not ones drawn anew", () => {
  expect(skill("∮Huyết Cuồng Loạn∮", 1)).toBe("dark");
  for (const name of ["∮Khoá Linh Hồn∮", "ㄨKhóa Linh Hồnㄨ"]) expect(skill(name, 6)).toBe("seal");
  expect(skill("Nhịp Đập Trái Tim", 4)).toBe("burst");
  for (const name of ["Hào Quang May Mắn", "Duy Trì Tín Ngưỡng"]) expect(skill(name, 6, -1, 8)).toBe("bless");
  expect(skill("ㄨNăng Lượng Oanh Tạcㄨ", 4)).toBe("bomb");
  for (const { look } of Object.values(EFFECTS)) expect(look).not.toMatch(/^20801309/);
});
test("fights show pictures made for fights, not what people wear or what belongs to windows", () => {
  const looks = Object.values(EFFECTS).flatMap(({ look, wide }) => (wide ? [look, wide] : [look]));
  for (const look of [...looks, ...CLASS_SKILL_LOOKS]) expect(look).toMatch(/^2080130(0|10000[2-9]|10001)/);
  expect(EFFECTS.fire.wide).toBe("2080130000463");
});
test("the Knight shows the set settled on 29 Dec, and monsters with longer names do not", () => {
  const shown = (name: string) => effectOf({}, name)?.look.slice(-3);
  const settled = { "Bài Sơn Đảo Hải": "442", "Hoành Tảo Thiên Quân!": "440", "Huyết Mê Cuồng Sát": "441", "Ngưng Khí Quyết": "447", "Thiên Ma Giải Thể": "443", "Ám Hồn": "446", "Táng Thần": "445" };
  for (const [name, look] of Object.entries(settled)) expect(shown(name)).toBe(look);
  expect(effectOf({}, "Bài Sơn Đảo Hải")?.own).toBe("2080130000439");
  expect(effectOf({}, "Hoành Tảo Thiên Quân")?.around).toBe(true);
  expect(effectOf({}, "Táng Thần Quần Thể")).toBeUndefined();
});
test("the element told by the server picks the picture of a Marksman skill", () => {
  const kinds = { "phi vũ": "wind", "viêm bạo": "fire" } as const;
  expect(effectOf(kinds, "Phi Vũ", 5)?.look).toBe("2080130000418");
  expect(effectOf(kinds, "Phi Vũ", 6)?.look).toBe("2080130000420");
  expect(effectOf(kinds, "Viêm Bạo!", 6)?.bullet).toBe("2080130000436");
  expect(effectOf(kinds, "Phi Vũ")).toBe(EFFECTS.wind);
});
test("stones fly before the earth breaks, and the wave is one for each target", () => {
  expect(effectOf({}, "Đại Địa Chi Nộ", 4)).toEqual({ look: "2080130000425", bullet: "2080130000434" });
  expect(effectOf({}, "Hải Vương Hống", 5)).toEqual({ look: "2080130000430", bullet: "2080130000437" });
});
test("a picture on black is added to the field, and only when all of it is", () => {
  const thing = (blend?: number) => ({ depth: 1, id: 1, matrix: { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 }, ...(blend ? { blend } : {}) });
  expect(isAdded([{ placed: [thing(8)] }, { placed: [] }, { placed: [thing(8)] }])).toBe(true);
  expect(isAdded([{ placed: [thing(8), thing()] }])).toBe(false);
  expect(isAdded([{ placed: [thing(4)] }])).toBe(false);
  expect(isAdded([{ placed: [] }])).toBe(false);
});
test("the chain skills of the rabbit throw a bolt that is turned to its goal, in every form of the name", () => {
  for (const name of ["Nhịp Đập Trái Tim", "Bảo Thạch*Nhịp Đập Trái Tim", "Quyến Luyến Không Rời"]) expect(effectOf({}, name)).toMatchObject({ look: "2080130900009", bullet: "2080130900008", aimed: true, beat: 0 });
});

test("the Warrior, the Musician and the Healer show the pictures of the trial set, and keep those Phan knew", () => {
  expect(effectOf({}, "Khai Sơn Chi Lực!")).toEqual(EFFECTS.slash);
  expect(effectOf({}, "Hậu Phát Chế Nhân")?.look).toBe("2080130000320");
  expect(effectOf({}, "Phá Toái")?.look).toBe("2080130000319");
  expect(effectOf({}, "Thôi Miên Khúc")?.look).toBe("2080130000333");
  expect(effectOf({}, "Áo Nghĩa - Tà Năng Kết Giới")).toEqual({ look: "2080130010016", wide: "2080130000433", also: true });
  expect(effectOf({}, "Thần Chi Mệnh")?.look).toBe("2080130000325");
  expect(effectOf({}, "Phục Sinh Thuật!")?.look).toBe("2080130000318");
  expect(effectOf({ "họa địa vi lao": "seal" }, "Họa Địa Vi Lao")?.look).toBe("2080130000021");
});
