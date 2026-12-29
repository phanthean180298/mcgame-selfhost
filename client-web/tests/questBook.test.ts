import { expect, test } from "vitest";
import { canTake, grouped, openGroups, rounds, waits, type LoopRow, type OpenQuest, type Taker } from "../src/game/questBook.ts";

const quest = (about: Partial<OpenQuest> = {}): OpenQuest => ({ id: 5, type: 2, name: "Tìm A Nhĩ", color: 0, least: 10, most: 160, gender: 2, ...about });
const taker = (about: Partial<Taker> = {}): Taker => ({ self: { level: 30, levelRe: 0, gender: 0, classId: 2 }, taken: new Set(), done: new Set(), count: () => 0, ...about });

test("a quest stands in the list only for the right level, gender and class", () => {
  expect(canTake(quest(), taker())).toBe(true);
  expect(canTake(quest({ least: 31 }), taker())).toBe(false);
  expect(canTake(quest({ gender: 1 }), taker())).toBe(false);
  expect(canTake(quest({ jobs: [1, 3] }), taker())).toBe(false);
  expect(canTake(quest({ jobs: [2] }), taker())).toBe(true);
});
test("quests after the rebirth look at the levels gained since then", () => {
  expect(canTake(quest({ reborn: true, least: 1, most: 9 }), taker())).toBe(false);
  expect(canTake(quest({ reborn: true, least: 1, most: 9 }), taker({ self: { level: 30, levelRe: 3, gender: 0, classId: 2 } }))).toBe(true);
});
test("a quest one has or has done is left out", () => {
  expect(canTake(quest(), taker({ taken: new Set([5]) }))).toBe(false);
  expect(canTake(quest(), taker({ done: new Set([5]) }))).toBe(false);
});
test("the quests before it must be done, all of them or one of them", () => {
  const before = [[2, 1, 1, 0], [2, 2, 1, 0]] as const;
  expect(canTake(quest({ before }), taker({ done: new Set([1]) }))).toBe(false);
  expect(canTake(quest({ before }), taker({ done: new Set([1, 2]) }))).toBe(true);
  expect(canTake(quest({ before, anyBefore: true }), taker({ done: new Set([1]) }))).toBe(true);
  expect(canTake(quest({ anyBefore: true }), taker())).toBe(false);
});
test("a thing that is needed first must be in the bag", () => {
  const before = [[1, 190, 2, 29]] as const;
  expect(canTake(quest({ before }), taker({ count: () => 1 }))).toBe(false);
  expect(canTake(quest({ before }), taker({ count: (table, id) => (table === 29 && id === 190 ? 2 : 0) }))).toBe(true);
});
test("quests stand under their kinds, the better colour first", () => {
  const all = grouped([{ id: 1, type: 4, name: "a", color: 0, state: 103 }, { id: 2, type: 2, name: "b", color: 1, state: 103 }, { id: 3, type: 4, name: "c", color: 0, state: 104 }, { id: 4, type: 4, name: "d", color: 3, state: 103 }]);
  expect(all.map(({ name }) => name)).toEqual(["Nhiệm vụ chính", "Nhiệm vụ phụ"]);
  expect(all[1]!.leaves.map(({ id }) => id)).toEqual([4, 3, 1]);
});
test("among quests that can be taken the higher level stands first", () => {
  const all = openGroups([quest({ id: 1, least: 5 }), quest({ id: 2, least: 20 }), quest({ id: 3, least: 99 })], taker());
  expect(all[0]!.leaves.map(({ id }) => id)).toEqual([2, 1]);
});
test("rounds one is in stand above those of the own level", () => {
  const row = (name: string, least: number, most: number): LoopRow => [name, 10, "", least, most, 600];
  const all = { 1: row("một", 200, 150), 4: row("bốn", 30, 160), 6: row("sáu", 40, 160), 7: row("bảy", 90, 160) };
  expect(rounds(all, new Map([[6, 3]]), 50)).toEqual([{ id: 6, name: "sáu", isTaken: true }, { id: 4, name: "bốn", isTaken: false }]);
  expect(rounds(all, new Map([[6, 10]]), 50).map(({ isTaken }) => isTaken)).toEqual([false, false]);
});
test("the time until a round can be taken again counts in started minutes", () => {
  expect(waits(undefined, 600, 0)).toBe(0);
  expect(waits(1_000_000, 600, 1_000_000 + 61_000)).toBe(9);
  expect(waits(1_000_000, 600, 1_000_000 + 700_000)).toBe(0);
});
