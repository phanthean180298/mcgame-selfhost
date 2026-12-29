import { expect, test } from "vitest";
import { clock, fitting, GOALS, mineOf, nextTime, roomOf, whyNotAt, whyNotOpen } from "../src/game/recruit.ts";

const now = new Date(2026, 11, 26, 23, 30, 20).getTime();
const room = (over: object = {}) => roomOf({ roomNo: 1, cid: 7, leaderName: "A", minLevel: 50, maxLevel: 80, fid: 14, type: 2, time: now, memberNum: 2, ...over });

test("a room of the server is read, and the own one only when there is one", () => {
  expect(room()).toMatchObject({ id: 1, leader: "7", least: 50, most: 80, goal: 14, kind: 2, count: 2 });
  expect(mineOf({ f: false })).toBeUndefined();
  expect(mineOf({ f: true, d: { cid: 7, fid: 13, time: 5, minLevel: 30, maxLevel: 40, members: [{ cid: 7, name: "A", level: 60, classId: 2 }], applyList: [] } })).toMatchObject({ leader: "7", members: [{ id: "7", name: "A", level: 60, kind: 2 }], asking: [] });
});
test("rooms are found by level, goal and hour", () => {
  const all = [room(), room({ roomNo: 2, minLevel: 90, maxLevel: 99 }), room({ roomNo: 3, fid: 1, type: 1 }), room({ roomNo: 4, time: now + 5 })];
  const ids = (wish: object): readonly number[] => fitting(all, { least: 30, most: 85, until: now, ...wish }).map(({ id }) => id);
  expect(ids({})).toEqual([1, 3]);
  expect(ids({ kind: 2 })).toEqual([1]);
  expect(ids({ kind: 1, goal: 1 })).toEqual([3]);
  expect(ids({ most: 95, until: now + 5 })).toEqual([1, 2, 3, 4]);
});
test("the hour is between five minutes and two hours away, also over midnight", () => {
  expect(clock(nextTime(now, 0, 40))).toBe("00:40");
  expect([whyNotAt(now, 0, 40), whyNotAt(now, 23, 36)]).toEqual([undefined, undefined]);
  expect(whyNotAt(now, 23, 33)).toContain("Thời gian server: 23 giờ 30 phút");
  expect(whyNotAt(now, 1, 31)).toBeDefined();
});
test("a search needs a goal and levels that fit", () => {
  const wish = { goal: 14, least: 50, most: 80 };
  expect(whyNotOpen(wish, 60)).toBeUndefined();
  expect(whyNotOpen({ ...wish, goal: 0 }, 60)).toContain("Chọn");
  expect(whyNotOpen({ ...wish, least: 40 }, 60)).toContain("50 cấp");
  expect(whyNotOpen({ ...wish, most: 40 }, 60)).toContain("cao nhất");
  expect(whyNotOpen(wish, 45)).toContain("Cấp độ của bạn");
  expect(new Set(GOALS.map(({ id }) => id)).size).toBe(17);
});
