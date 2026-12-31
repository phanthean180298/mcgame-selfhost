import { expect, test } from "vitest";
import { KNIGHT, KNIGHT_AWAKENED } from "../src/game/knightSkills.ts";
import { effectOf, isAwakened, looksOf } from "../src/game/effects.ts";

const shown = (name: string) => effectOf({}, name);
test("every skill of the Knight has its own drawn picture, and longer names of monsters do not", () => {
  const looks = Object.entries(KNIGHT).filter(([name]) => name !== "áo nghĩa - nộ lôi chiến").map(([, { look }]) => look);
  expect(looks).toHaveLength(14);
  expect(new Set(looks).size).toBe(14);
  for (const effect of [...Object.values(KNIGHT), ...Object.values(KNIGHT_AWAKENED)]) for (const look of looksOf(effect)) expect(look).toMatch(/^2080130910\d{3}$/);
  expect(shown("Táng Thần Quần Thể")).toBeUndefined();
});
test("an awakened skill keeps all pictures of the plain one and adds a sign of its own", () => {
  for (const name of ["Bài Sơn Đảo Hải", "Hoành Tảo Thiên Quân", "Huyết Mê Cuồng Sát", "Ám Hồn", "Táng Thần"]) {
    const [plain, awakened] = [looksOf(shown(name)!), looksOf(shown(`${name}!`)!)];
    expect(awakened).toEqual(expect.arrayContaining([...plain]));
    expect(awakened.length).toBeGreaterThan(plain.length);
  }
  expect([isAwakened(" Nộ Lôi Chiến"), isAwakened("Nộ Lôi Chiến"), isAwakened("Áo Nghĩa - Nộ Lôi Chiến")]).toEqual([true, false, false]);
});
test("only the pictures changed: who walks up and who shoots stays as it was", () => {
  const around = Object.entries(KNIGHT).filter(([, effect]) => effect.around).map(([name]) => name);
  const shooting = Object.entries(KNIGHT).filter(([, effect]) => effect.bullet).map(([name]) => name);
  expect([around, shooting]).toEqual([["hoành tảo thiên quân"], ["liệt diệm"]]);
  for (const effect of Object.values(KNIGHT)) expect(effect.beat).toBeUndefined();
});
test("each blow of the fire lotus takes one of six strikes, and ghosts run with the mountain skill", () => {
  expect(shown("Hồng Liên Xung Trảm")?.layers?.find(({ any }) => any)?.any).toHaveLength(6);
  expect(shown("Bài Sơn Đảo Hải")?.layers?.map(({ on }) => on)).toEqual(["way", "caster"]);
});
