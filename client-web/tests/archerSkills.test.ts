import { expect, test } from "vitest";
import { ARCHER } from "../src/game/archerSkills.ts";
import { effectOf, looksOf, type Effect } from "../src/game/effects.ts";

const everything = [...ARCHER.shots, ...ARCHER.awakened, ...ARCHER.help] as readonly (readonly [string, Effect])[];
/** The elements each skill has in the data of the game. */
const ELEMENTS: Readonly<Record<string, readonly number[]>> = {
  "Phi Vũ": [1, 2, 3, 4, 5, 6], "Nguyên Tố Xung Kích": [1, 2, 3, 4, 5, 6], "Băng Trùy": [5], "Viêm Bạo": [6], "Vẫn Thạch": [4], "Cuồng Phong Đạn": [3],
  "Đại Địa Chi Nộ": [4], "Hải Vương Hống": [5], "Nộ Hỏa Xung Thiên": [6], "Vân Phong Biến Chuyển": [3], "Tinh Hà Chấn Động": [1, 2],
};
test("every attack of the Marksman has its own drawn picture in each of its elements", () => {
  const looks = Object.entries(ELEMENTS).flatMap(([name, elements]) => elements.map((element) => effectOf({}, name, element)?.look));
  expect(new Set(looks).size).toBe(looks.length);
  expect(ARCHER.shots).toHaveLength(looks.length);
  for (const [, effect] of everything) for (const look of looksOf(effect)) expect(look).toMatch(/^2080130920[1-7]\d\d$/);
  expect(effectOf({}, "Viêm Bạo", 5)).toBeUndefined();
});
test("an awakened skill keeps the picture on the struck and adds a sign of its own", () => {
  for (const [name, elements] of Object.entries(ELEMENTS)) for (const element of elements) {
    if (name === "Nguyên Tố Xung Kích") continue;
    const [plain, awakened] = [effectOf({}, name, element)!, effectOf({}, `${name}!`, element)!];
    expect(awakened.look).toBe(plain.look);
    expect(awakened.shot?.goal).toBe(plain.shot?.goal);
    expect(looksOf(awakened).some((look) => !looksOf(plain).includes(look))).toBe(true);
  }
});
test("only the pictures changed: every attack shoots from where the Marksman stands, and help is no shot", () => {
  for (const [, effect] of everything) expect([effect.around, effect.beat, effect.own, effect.wide]).toEqual([undefined, undefined, undefined, undefined]);
  for (const [, effect] of [...ARCHER.shots, ...ARCHER.awakened]) expect([Boolean(effect.bullet), effect.aimed, Boolean(effect.shot)]).toEqual([true, true, true]);
  for (const [, effect] of ARCHER.help) expect([effect.bullet, effect.shot]).toEqual([undefined, undefined]);
});
test("the five skills that help have pictures, whatever the element", () => {
  for (const name of ["Linh Năng Minh Mẫn", "Áo Nghĩa - Linh Năng Minh Mẫn", "Thần Hộ Mệnh", "Nguyên Tố Tịnh Hóa", "Ly Tử Ngoại Xác", "Vô Tận Thiên Khung"]) expect(effectOf({}, name)?.look).toMatch(/^20801309207/);
});
