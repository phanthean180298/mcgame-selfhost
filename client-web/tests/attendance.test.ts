import { expect, test } from "vitest";
import { attendanceOf, canTakeAward, daysOf, missedDays, signedOf } from "../src/game/attendance.ts";

const answer = (over: object = {}, date = 24) => attendanceOf({
  time: { year: 2026, month: 12, date },
  conf: { start: 0, surpriseDay: 6, luckyDay: 4, luckyPoint: [0, 499, 999, 1999, 4999, 9999], luckyGold: [0, 500, 1000, 2000, 5000, 10000], retroactivePrice: 50, critPrice: 100, closeOnKey: 1,
    iInfo: { 1: { inc: 1, iid: 408, number: 1 }, 2: { inc: 2, iid: 9, number: 2 }, 3: { inc: 4, iid: 4080, number: 1 } } },
  data: { actDays: { 1: true, 3: true }, crit: 10, getAwardTime: { day: 0, flag: false }, ...over },
} as never);

test("the days stand under their weekday, with the two special ones", () => {
  const days = daysOf(answer());
  expect(days).toHaveLength(31);
  expect(days[0]).toEqual({ day: 1, column: 2, kind: "", isSigned: true, isToday: false });
  expect(days.filter(({ kind }) => kind === "lucky").map(({ day }) => day)).toEqual([3, 10, 17, 24, 31]);
  expect(days.filter(({ kind }) => kind === "surprise").map(({ day }) => day)).toEqual([5, 12, 19, 26]);
});
test("the numbers of the week and the gifts are read", () => {
  const { need, gold, gifts } = answer();
  expect([need, gold]).toEqual([4999, 5000]);
  expect(gifts).toEqual({ daily: [{ item: 408, count: 1 }], surprise: [{ item: 9, count: 2 }], extra: [{ item: 4080, count: 1 }] });
});
test("missed days start with the event", () => {
  expect(missedDays(answer({}, 5))).toEqual([2, 4]);
  expect(missedDays({ ...answer({}, 5), first: 3 })).toEqual([4]);
});
test("gold needs every day of the month and is given once", () => {
  const actDays = Object.fromEntries(Array.from({ length: 24 }, (_, index) => [index + 1, true]));
  const full = answer({ actDays, getAwardTime: { day: 24, flag: false } });
  expect(canTakeAward(full)).toBe(true);
  expect(canTakeAward({ ...full, signed: { ...full.signed, hasAward: true } })).toBe(false);
  expect(canTakeAward(answer({ getAwardTime: { day: 24, flag: false } }))).toBe(false);
  expect(signedOf(undefined).days.size).toBe(0);
});
test("an empty answer is told, not drawn", () => { expect(() => attendanceOf({})).toThrow("báo danh"); });
