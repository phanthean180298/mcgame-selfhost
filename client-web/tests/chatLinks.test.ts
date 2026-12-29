/** Things named in the chat go out and come in as in the original. */
import { expect, test } from "vitest";
import { codesIn, partsOf, withCodes, type ChatLink } from "../src/game/chatLinks.ts";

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
test("pets go out with their number and their colour, and two of one name stay two", () => {
  const [one, other]: readonly ChatLink[] = [{ pet: 57, rank: 3, name: "Tuyết Hồ" }, { pet: 60, rank: 4, name: "Tuyết Hồ" }];
  const sent = withCodes("[Tuyết Hồ] đổi [Tuyết Hồ]", [one!, other!]);
  expect(sent).toBe("[@PET|57|Tuyết Hồ|3|0|0] đổi [@PET|60|Tuyết Hồ|4|0|0]");
  expect(partsOf(sent)).toEqual([one, " đổi ", other]);
});
test("a name keeps square brackets of its own", () => {
  const pet: ChatLink = { pet: 57, rank: 4, name: "Lôi Lân Ảnh [Tiến Hóa]" };
  const sent = withCodes("[Lôi Lân Ảnh [Tiến Hóa]] đây", [pet]);
  expect(sent).toBe("[@PET|57|Lôi Lân Ảnh [Tiến Hóa]|4|0|0] đây");
  expect(partsOf(sent)).toEqual([pet, " đây"]);
  expect(partsOf(codesIn('<font color="#FFFF00"><a href="event:L_PET|57|Lôi Lân Ảnh [Tiến Hóa]">[Lôi Lân Ảnh [Tiến Hóa]]</a></font> đây'))).toEqual([pet, " đây"]);
  expect(partsOf("[@ITT|9|Tạp Thảo [test]]")).toEqual([{ equipment: false, template: 9, name: "Tạp Thảo [test]" }]);
});
test("a thing of somebody goes out with its own number, and comes in under its full name", () => {
  expect(withCodes("[Giáp Thánh Hi]", [{ thing: 2831, equipment: true, rank: 4, name: "Giáp Thánh Hi" }])).toBe("[@EQ|2831|Giáp Thánh Hi|4|0|0]");
  expect(partsOf(codesIn('<font color="#FFFF00"><a href="event:L_EQ|2831|Trác Việt Giáp Thánh Hi">[Trác Việt Giáp Thánh Hi]</a></font>'))).toEqual([{ thing: 2831, equipment: true, rank: 4, name: "Trác Việt Giáp Thánh Hi" }]);
});
test("achievements go out in the form of the original and come in again", () => {
  const deed: ChatLink = { achievement: 12, name: "Tân thủ" };
  expect(withCodes("xem [Tân thủ]", [deed])).toBe("xem [@ACH|12|Tân thủ|8|0|0]");
  expect(partsOf(codesIn('<a href="event:L_ACH|12|Tân thủ">[Tân thủ]</a>'))).toEqual([deed]);
});
test("a name that was wiped out of the bar is not sent", () => {
  expect(withCodes("chào", [book])).toBe("chào");
});
test("what the server sends on becomes things again", () => {
  const sent = 'bán <font color="#FFFF00"><a href="event:L_PET|57|Tuyết Hồ">[Tuyết Hồ]</a></font> và <a href="event:L_ITT|2003|Sách &#39;Phi&#39;">[Sách &#39;Phi&#39;]</a>';
  expect(partsOf(codesIn(sent))).toEqual(["bán ", { pet: 57, rank: 4, name: "Tuyết Hồ" }, " và ", { equipment: false, template: 2003, name: "Sách 'Phi'" }]);
  expect(partsOf(codesIn('<font color="#33FF66"><a href="event:L_MA|3|Xuất Vân">[Xuất Vân]</a></font>'))).toEqual(["[Xuất Vân]"]);
});
