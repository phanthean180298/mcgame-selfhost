import { expect, test } from "vitest";
import { giftFor, NO_CHOICE } from "../src/game/questGift.ts";
import type { ItemRow, QuestRow, Thing } from "../src/ui/data.ts";

const gift = (id: number): Thing => [`Quà ${id}`, 1, "", 1, id, 19, id * 10];
const quest = (choose: boolean): QuestRow => ["Tên", "", "", "", 0, 0, [], [gift(1), gift(2), gift(3)], { type: 2, kind: "", color: 0, pays: 1, ...(choose ? { choose: true as const } : {}) }];
const rows: Readonly<Record<number, readonly [level: number, jobs: readonly number[]]>> = { 1: [1, [9]], 2: [50, [4]], 3: [10, [4]] };
const rowOf = async ([, , , , id]: Thing): Promise<ItemRow> => ["", "", "", rows[id]![0], 0, rows[id]![1], 0, 0];

test("without a choice the first gift for the own class and level is taken", async () => {
  expect(await giftFor(quest(true), { job: 4, level: 20 }, rowOf)).toBe(30);
  expect(await giftFor(quest(true), { job: 4, level: 5 }, rowOf)).toBe(20);
  expect(await giftFor(quest(true), { job: 2, level: 99 }, rowOf)).toBe(10);
});
test("other quests need no choice", async () => {
  expect(await giftFor(quest(false), { job: 4, level: 20 }, rowOf)).toBe(NO_CHOICE);
  expect(await giftFor(undefined, { job: 4, level: 20 }, rowOf)).toBe(NO_CHOICE);
});
