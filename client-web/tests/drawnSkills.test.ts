import { expect, test } from "vitest";
import { effectOf, looksOf } from "../src/game/effects.ts";
import { HEALER, HEALER_AWAKENED } from "../src/game/healerSkills.ts";
import { HUNTER, HUNTER_AWAKENED } from "../src/game/hunterSkills.ts";
import { MUSICIAN, MUSICIAN_AWAKENED } from "../src/game/musicianSkills.ts";
import { WARRIOR, WARRIOR_AWAKENED } from "../src/game/warriorSkills.ts";

const SETS = [["930", WARRIOR, WARRIOR_AWAKENED, 12], ["940", HUNTER, HUNTER_AWAKENED, 11], ["950", HEALER, HEALER_AWAKENED, 13], ["960", MUSICIAN, MUSICIAN_AWAKENED, 16]] as const;
const shown = (name: string) => effectOf({}, name);
const plainOnes = (set: object) => Object.entries(set).filter(([name]) => !name.startsWith("áo nghĩa"));

test("every skill of the four classes has a drawn picture of its own, in the numbers of its class", () => {
  for (const [family, plain, awakened, many] of SETS) {
    expect(plainOnes(plain)).toHaveLength(many);
    expect(Object.keys(awakened)).toHaveLength(6);
    const effects = [...plainOnes(plain).map(([, effect]) => effect), ...Object.values(awakened)];
    expect(new Set(effects.map(({ look }) => look)).size).toBe(effects.length);
    for (const effect of effects) for (const look of looksOf(effect)) expect(look).toMatch(new RegExp(`^2080130${family}\\d{3}$`));
  }
});
test("an awakened skill has its own pictures, and one without any shows the plain ones", () => {
  for (const [, plain, awakened] of SETS) for (const name of Object.keys(awakened)) {
    expect(shown(`${name}!`)).toBe(awakened[name]);
    expect(shown(name)).toBe(plain[name]);
    expect(shown(name)).not.toBe(shown(`${name}!`));
  }
  expect(shown("Hỗn Ma Âm!")).toBe(shown("Hỗn Ma Âm"));
});
test("only the pictures changed: nobody sweeps about himself, no chain gets another rhythm, and only skills told by a cast send something flying", () => {
  const shooting: string[] = [];
  for (const [, plain, awakened] of SETS) for (const [name, effect] of [...Object.entries(plain), ...Object.entries(awakened)]) {
    expect([effect.around, effect.beat, effect.wide]).toEqual([undefined, undefined, undefined]);
    if (effect.bullet) shooting.push(name);
  }
  const close = ["khai sơn chi lực", "phá toái", "xung kích", "hậu phát chế nhân", "thuẫn kích", "phá giáp kích"];
  expect(shooting.filter((name) => close.includes(name))).toEqual([]);
});
test("the secret forms look like the skill they grew from", () => {
  for (const name of ["Kinh Nhận Bích Lũy", "Tấn Tiệp Thủ Hộ", "Thiên Bích Chúc Phúc", "Tà Năng Kết Giới"]) expect(shown(`Áo Nghĩa - ${name}`)).toEqual(shown(name));
});
test("Cường Dũ! was not drawn and keeps the picture chosen by its name", () => {
  expect(effectOf({ "cường dũ": "heal" }, "Cường Dũ!")?.look).toBe("2080130000022");
});
