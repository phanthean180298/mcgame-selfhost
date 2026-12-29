import { expect, test } from "vitest";
import { gotOf, NOTES, wordsIn } from "../src/game/chat.ts";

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
