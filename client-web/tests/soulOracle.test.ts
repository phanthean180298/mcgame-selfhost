import { expect, test } from "vitest";
import { drawnOf, exchange, isLit, keepAll, litOf } from "../src/game/soulOracle.ts";
import type { Dict } from "../src/game/battle.ts";
import type { Session } from "../src/game/session.ts";

const having = (self: Dict, answer: Dict): Session => { const one = { self, learnSouls: (news: Dict) => { one.self = { ...one.self, ...news }; }, askFor: async () => answer, ask: async () => answer }; return one as unknown as Session; };

test("the tray keeps the order of its places and leaves out the empty ones", () => {
  expect([...drawnOf({ tempSoulData: { 3: 41, 1: 7, 2: 0 } })]).toEqual([[1, 7], [3, 41]]);
});
test("the first ball is always lit, and one more at most", () => {
  expect([litOf({}), isLit({ crystalSid: 3 }, 1), isLit({ crystalSid: 3 }, 3), isLit({ crystalSid: 3 }, 2)]).toEqual([1, true, true, false]);
});
test("what is kept moves from the tray to the bag", async () => {
  const session = having({ tempSoulData: { 1: 7, 2: 8 }, soulBagData: { open: 2, data: {} } }, { data: { 1: { f: 1, index: 1, soulData: { s: 2, sid: 7, exp: 0 } } } });
  expect(await keepAll(session)).toBe(1);
  expect([...drawnOf(session.self)]).toEqual([[2, 8]]);
  expect(session.self.soulBagData).toEqual({ open: 2, data: { 2: { s: 2, sid: 7, exp: 0 } } });
});
test("an exchange without enough shards changes nothing", async () => {
  const session = having({ soulChip: 3 }, { type: 3 });
  await expect(exchange(session, 1)).rejects.toThrow("Không đủ Mảnh Vỡ");
  expect(session.self.soulChip).toBe(3);
});
