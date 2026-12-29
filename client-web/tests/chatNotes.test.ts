import { expect, test } from "vitest";
import { coinsOf, expOf, gotOf, NOTES, wordsIn } from "../src/game/chat.ts";

test("a thing that comes into the bag is a personal note in its own colour", () => {
  const got = gotOf({ n: "Sách Mở Rộng Túi Đồ", q: 10, c: 2 });
  expect(got).toEqual({ room: "personal", who: "", words: "Nhận: ", thing: { name: "Sách Mở Rộng Túi Đồ", color: 2, count: 10 } });
  expect(wordsIn(got!)).toBe("Nhận: Sách Mở Rộng Túi Đồ x10");
});
test("one thing needs no number, and nothing without a name is told", () => {
  expect(wordsIn(gotOf({ n: "Kiếm", q: 1, c: 0 })!)).toBe("Nhận: Kiếm");
  expect(gotOf({ q: 3 })).toBeUndefined();
});
test("each note has the channel of the original, and passing notes have none", () => {
  expect([NOTES.onSystemSay, NOTES.onBlueMsg, NOTES.onRedMsg, NOTES.onMidNote]).toEqual(["system", "personal", "event", undefined]);
});
test("money and experience are told with the words of the original", () => {
  expect([coinsOf("moneyBind", 820), coinsOf("gold", -18), expOf(164)].map((line) => line?.words)).toEqual(["Nhận: 820 Ngân phiếu", "Mất: 18 Vàng", "Nhận 164 điểm kinh nghiệm"]);
  expect([coinsOf("money", 0), coinsOf("honor", 5), expOf(0)]).toEqual([undefined, undefined, undefined]);
});
