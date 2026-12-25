import { expect, test } from "vitest";
import { bigAfter, courseOf } from "../src/game/course.ts";

const names = { daily: { 6: "Câu cá", 40: "Ước nguyện" }, weekly: { 1: "Phụ bản" } };
const news = (dd: unknown) => ({ start: "01/12", end: "31/12", days: 6, flag: { lev: 3, exp: 120, p: 1, awd1: 2, awd2: 0, spIndex: 40, dd, wd: { 1: "2/5" } } }) as never;
test("goals of the day stay hidden until they are opened", () => {
  const course = courseOf(news(false), names);
  expect([course.daily, course.level, course.exp, course.isPaid, course.freeTaken]).toEqual([undefined, 3, 120, true, 2]);
  expect(course.weekly).toEqual([{ id: 1, words: "Phụ bản: 2/5", exp: 280, isSpecial: false, isReady: false }]);
});
test("a finished goal can be taken once and the special one pays more", () => {
  const { daily } = courseOf(news({ 40: "true", 6: "exped" }), names);
  expect(daily).toEqual([
    { id: 6, words: "Câu cá: Đã hoàn thành", exp: 120, isSpecial: false, isReady: false },
    { id: 40, words: "Ước nguyện: Đã hoàn thành", exp: 150, isSpecial: true, isReady: true },
  ]);
});
test("the next big prize is every fifth level", () => {
  expect([0, 4, 5, 69, 70].map(bigAfter)).toEqual([5, 5, 10, 70, undefined]);
});
