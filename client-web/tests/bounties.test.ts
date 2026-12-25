import { expect, test } from "vitest";
import { Bounties, bountiesOf } from "../src/game/bounties.ts";
import { progressOf } from "../src/game/quests.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const row = (id: number, c = 0): Value => ({ id, c, data: { name: `Q${id}` } });
const board = (answers: Record<string, Value>, asked: [string, ...Value[]][] = [], quests = 0): Bounties =>
  new Bounties({ quests: new Map(Array.from({ length: quests }, (_, id) => [id, {}])), ask: (call: string, ...parts: Value[]) => { asked.push([call, ...parts]); return Promise.resolve(answers[call] ?? null); } } as unknown as Session);

test("keeps the number of a place when one before it is taken", () => {
  expect(bountiesOf([null, row(5, 3)])).toEqual([{ place: 1, quest: 5, name: "Q5", color: 3 }]);
});
test("takes by the place and removes only that one", async () => {
  const asked: [string, ...Value[]][] = [];
  const all = board({ initCB: { f: true, data: [null, row(5), row(6)] }, takeCBQuest: { f: true, i: 1 } }, asked);
  await all.load();
  await all.take(all.list[0]!);
  expect(asked[1]).toEqual(["takeCBQuest", 1]);
  expect(all.list.map(({ quest }) => quest)).toEqual([6]);
});
test("says why the board was not refreshed and keeps it", async () => {
  const all = board({ initCB: { f: true, data: [row(5)] }, initCBByItem: { f: false, t: 1 } });
  await all.load();
  await expect(all.refresh(2)).rejects.toThrow("4 lần");
  expect(all.list).toHaveLength(1);
});
test("takes no more than 25 quests", async () => {
  await expect(board({}, [], 25).take({ place: 0, quest: 1, name: "", color: 0 })).rejects.toThrow("giới hạn");
});
test("knows the colour of a bounty in progress", () => { expect(progressOf({ qid: 5, c: 4 }).color).toBe(4); });
