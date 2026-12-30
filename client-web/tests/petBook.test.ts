import { expect, test, vi } from "vitest";
import * as book from "../src/game/petBook.ts";
import type { BookData, BookEntry } from "../src/game/petBook.ts";
import type { Session } from "../src/game/session.ts";

const entry = (id: number, kind: number, more: Partial<BookEntry> = {}): BookEntry => ({ id, kind, name: `Pet ${id}`, pet: 100 + id, need: 1500, evolves: false, skills: [], map: "", about: "", level: 1, sign: 1, rank: 1, element: 0, catching: 0, look: "", colour: 0, icon: "", talents: [], hidden: [], ...more });
const data: BookData = { entries: [entry(1, 1, { gives: [7, 1920, false] }), entry(2, 1), entry(3, 9, { gives: [7, 1920, false], evolves: true })], paper: "", stamps: ["", ""], guide: "" };
const open = (...ids: readonly number[]): Record<string, { actived: boolean; activedNum: number }> => Object.fromEntries(ids.map((id) => [id, { actived: true, activedNum: 1500 }]));

test("quick opening costs one gold for five missing energy, the rest rounded up", () => {
  expect(book.goldFor({}, data.entries[0]!)).toBe(300);
  expect(book.goldFor({ 1: { actived: false, activedNum: 1494 } }, data.entries[0]!)).toBe(2);
  expect(book.goldFor(open(1), data.entries[0]!)).toBe(0);
});
test("open pets add up, and a kind gives its own only when all of it is open", () => {
  expect(book.totalsOf({}, data)).toEqual([]);
  expect(book.totalsOf(open(1, 3), data)).toEqual([[7, 3840]]);
  expect(book.totalsOf(open(1, 2), data)).toEqual([[5, 480], [7, 1920], [11, 240], [13, 1]]);
  expect(book.progressOf(open(1, 3), book.inKind(data, 1))).toEqual([1, 2]);
});
test("a half filled entry is not open", () => {
  const half = { 3: { actived: false, activedNum: 700 } };
  expect(book.isActive(half, data.entries[2]!)).toBe(false);
  expect(book.filledOf(half, data.entries[2]!)).toBe(700);
  expect([book.mayEvolve(half, data), book.mayEvolve(open(3), data), book.mayEvolve(open(1), data)]).toEqual([false, true, false]);
});
test("the words of the original", () => {
  expect(book.kindWords(1)).toBe("kích hoạt toàn bộ pet Công mpháp +480 Bạo +1 Tốc +240");
  expect(book.kindWords(10)).toBe("kích hoạt toàn bộ pet");
  expect(book.talentRange(1480)).toEqual([1184, 1776]);
});
test("the calls carry what the server reads", async () => {
  const askUnless = vi.fn().mockResolvedValue({});
  const session = { askUnless } as unknown as Session;
  await book.fillEntry(session, data.entries[0]!, 20);
  await book.buyEntry(session, data.entries[1]!, 300);
  expect(askUnless.mock.calls).toEqual([["onMidNote", "activePet", { num: 20, pid: 1 }], ["onMidNote", "activePetGold", { num: 300, pid: 2, moneyType: "gold" }]]);
});
