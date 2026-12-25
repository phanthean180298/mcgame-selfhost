import { expect, test } from "vitest";
import { FINDINGS, REACHED, SPECIALS } from "../src/game/special.ts";

test("each thing asks its own question and sends the arguments of the original", () => {
  const sent = (id: number, answer = "", count = 1): readonly unknown[] => { const { call, args } = SPECIALS.get(id)!; return [call, ...args(answer, count)]; };
  expect(sent(1033, " An ")).toEqual(["useSeek", "An"]);
  expect(sent(1036, "5")).toEqual(["useTransport", 5, true]);
  expect(sent(2947, "5")).toEqual(["useTransportGroup", 5]);
  expect(sent(2126, "Tên mới")).toEqual(["changeNameByCard", "Tên mới"]);
  expect(sent(32, " An ", 3)).toEqual(["useIntimacyItem", "An", 3, 32]);
  expect(sent(2844)).toEqual(["changeCharSex"]);
  expect(sent(3552)).toEqual(["unGroupAFK", null, false]);
});
test("a search tells what it found, or that nothing was found", () => {
  expect(FINDINGS.onCharPos!(null)).toContain("không online");
  expect(FINDINGS.onCharPos!({ name: "An", line: 1, mName: "Vân Đài", x: "3", y: "4" })).toContain("An đang ở kênh 1 tại Vân Đài");
  expect(FINDINGS.onNpcPos!(null)).toContain("Không tìm thấy");
  expect(FINDINGS.onNpcPos!([{ name: "Tô Mộc", mName: "Vân Đài", posX: 3, posY: 4 }])).toContain("Tô Mộc đang ở Vân Đài");
  expect(FINDINGS.onTrack!(false)).toBeDefined();
  expect(FINDINGS.onTrack!(true)).toBeUndefined();
});
test("a transport reaches the 55 maps of the table", () => expect(new Set(REACHED).size).toBe(55));
