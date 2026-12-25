import { expect, test } from "vitest";
import { askWords, CARDS, shareOf, usedNow, vipOf, whyNotBuy, type Right } from "../src/game/vip.ts";

const right: Right = { id: 2, words: "", short: "", kind: 2, times: 1, amounts: [], marks: [] };
test("reads the state and keeps what was taken when a card is bought", () => {
  const first = vipOf({ flag: 1, data: { pmExp: 500, activeType: 1, keepDay: 2, activeTime: 1000 }, processFlag: { 2: { day: "11|26|6", type: 1, time: 1 } }, findback: true });
  expect(first).toMatchObject({ level: 1, card: 1, until: 1000 + 2 * 86_400_000, canCatchUp: true });
  expect(vipOf({ level: 2, data: { activeType: 2 } }, first)).toMatchObject({ level: 2, taken: first.taken, canCatchUp: true });
});
test("a daily right counts for its day and a monthly one for its month", () => {
  const vip = { ...vipOf({}), taken: { 2: { day: "11|26|6", type: 1, time: 1 }, 10: { day: "11", type: 2, time: 1 } } };
  expect(usedNow(right, vip, new Date(2026, 11, 26))).toBe(1);
  expect(usedNow(right, vip, new Date(2026, 11, 27))).toBe(0);
  expect(usedNow({ ...right, id: 10 }, vip, new Date(2026, 11, 31))).toBe(1);
});
test("fills the bar by levels of the same length", () => {
  expect([shareOf(0), shareOf(7500), shareOf(15_000), shareOf(2_000_000)]).toEqual([0, 1 / 16, 1 / 8, 1]);
});
test("never sells a lower card than the running one", () => {
  const vip = { ...vipOf({}), level: 3, card: 2 };
  expect(whyNotBuy(vip, 1)).not.toBe("");
  expect(whyNotBuy(vip, 3)).toBe("");
  expect(askWords(vipOf({}), CARDS[2])).toContain("688");
});
