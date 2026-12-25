/** Sublimation, Kỳ Linh and magic weapons in the tips, with texts as the server stores them. */
import { expect, test } from "vitest";
import { extrasOf, grownLines, roundWords, skillWords, spiritWords, sublimeLines, type SublimeRow } from "../src/game/gearExtras.ts";
import type { NameTables } from "../src/game/tips.ts";

const names = { props: { 1: "Giới hạn HP", 4: "Công vật lý", 5: "Công ma pháp", 11: "Tốc độ", 13: "Bạo kích" }, elements: { 1: "Quang" } } as unknown as NameTables;
const row: SublimeRow = [0.0004, [[4, 9], [5, 7]], [[1, 36], [11, 4]]];

test("sublimation tells other numbers for weapons than for armour", () => {
  const { sublime } = extrasOf({ flag: '{"sublimeId":1,"sublimeAdd":0,"sublimeElement":1}' });
  const words = (place: number): readonly string[] => sublimeLines(sublime!, row, place, names).map((line) => line.words + (line.value ?? ""));
  expect(words(3)).toEqual(["Thuộc tính thăng hoa (+1):", "Công vật lý: 9", "Công ma pháp: 7", "Tăng sát thương đối với nguyên tố Quang: 0.04%"]);
  expect(words(4).slice(1)).toEqual(["Giới hạn HP: 36", "Tốc độ: 4", "Giảm sát thương đối với nguyên tố Quang: 0.04%"]);
});
test("Kỳ Linh lines wear the colour of their share", () => {
  const { spirits } = extrasOf({ flag2: '{"0":{"t":1,"v":50.2,"max":100},"1":{"t":62,"v":0.02,"max":0.02},"2":{"t":13,"v":0.1,"max":2}}' });
  expect(spirits!.map(spiritWords).map(({ value, color, after }) => [value, color, after])).toEqual([["51", "purple", undefined], ["2.000%", "orange", " (Đầy)"], ["0.100", "common", undefined]]);
});
test("a small magic weapon grows with its stars", () => {
  const { grown } = extrasOf({ flag: '{"succ0":{"propType":4,"propVal":3000},"succ2":{"propType":13,"propVal":3.5}}' });
  expect(grownLines(grown!, 2, names).map(({ value, after }) => [value, after])).toEqual([["3.360", " (12%)"], ["3.9", " (12%)"]]);
});
test("broken or empty flags tell nothing", () => {
  for (const flag of ["", null, "{oops", "7"]) expect(extrasOf({ flag, flag2: flag, flag3: flag })).toEqual({});
  expect(extrasOf({ flag3: '{"1":[5,0,77]}' })).toEqual({ stoneSkill: 77 });
});
test("rounds and skill steps", () => {
  expect([roundWords(0, 0), roundWords(3, 0), roundWords(7, 12), roundWords(8, 50), skillWords("Lôi", 3)]).toEqual(["", "[Vòng 3]", "[Vòng 7]+12", "[Vòng 8]", "Lôi III"]);
});
