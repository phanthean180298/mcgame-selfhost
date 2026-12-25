/** Things named in the chat go out and come in as in the original. */
import { expect, test } from "vitest";
import { partsOf, withCodes, type ChatLink } from "../src/game/chatLinks.ts";

const book: ChatLink = { equipment: false, template: 2003, name: "Sách Phi Hành" };
test("names become codes when sent and things again when read", () => {
  const sent = withCodes("bán [Sách Phi Hành] rẻ", [book]);
  expect(sent).toBe("bán [@ITT|2003|Sách Phi Hành] rẻ");
  expect(partsOf(sent)).toEqual(["bán ", book, " rẻ"]);
});
test("codes of the original with colour are read, other kinds stay as names", () => {
  expect(partsOf("[@EQT|15|Kiếm|8|0|0]")).toEqual([{ equipment: true, template: 15, name: "Kiếm" }]);
  expect(partsOf("tới [@MA|3|Xuất Vân] nhé")).toEqual(["tới ", "[Xuất Vân]", " nhé"]);
  expect(partsOf("[xin chào]")).toEqual(["[xin chào]"]);
});
