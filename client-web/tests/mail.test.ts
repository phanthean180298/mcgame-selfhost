import { expect, test } from "vitest";
import { daysLeft, fromSystem, hasGift, isRead, mailOf } from "../src/game/mail.ts";

const DAY = 86_400_000;
const row = { id: 7, senderId: 0, sn: "Hệ thống", receiverId: 185, subject: "Quà", text: "a &lt;b&gt; &amp;amp;", money: 0, gold: 0, itemType: -1, itemId: 0, stackNum: 0, date: 100 * DAY, readDate: -1 };

test("shows hidden markup as it was typed", () => { expect(mailOf(row).text).toBe("a <b> &amp;"); });
test("knows what lies in a mail", () => {
  expect(hasGift(mailOf(row))).toBe(false);
  expect(hasGift(mailOf({ ...row, money: 5 }))).toBe(true);
  expect(mailOf({ ...row, itemType: 29, itemId: 4841, stackNum: 2 }).gift).toEqual({ equipment: false, template: 4841, count: 2 });
  expect(mailOf({ ...row, itemType: 19, itemId: 12, stackNum: 1 }).gift?.equipment).toBe(true);
});
test("stays 30 days, and 10 days once it is read", () => {
  expect(daysLeft(mailOf(row), 101 * DAY)).toBe(29);
  expect(daysLeft(mailOf({ ...row, readDate: 100 * DAY }), 101 * DAY)).toBe(9);
  expect(daysLeft(mailOf(row), 200 * DAY)).toBe(0);
});
test("tells mails of the system from mails of players", () => {
  expect(fromSystem(mailOf(row))).toBe(true);
  expect(fromSystem(mailOf({ ...row, senderId: 3 }))).toBe(false);
  expect(isRead(mailOf(row))).toBe(false);
});
