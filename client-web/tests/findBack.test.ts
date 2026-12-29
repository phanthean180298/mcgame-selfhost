import { expect, test } from "vitest";
import { afterBuying, bountyExp, bountyWork, colourName, isEmpty, leftOf, missingOf } from "../src/game/findBack.ts";

const answer = { num: { xiuxing: 0, xueyuan: 1, chongwu: 1, panjun: 1, feimo: 0, xuanshang_num: 8, xuanshang_refresh: 1, xuanshang_color: 2 }, exp: { xiuxing: 700, xueyuan: 50, feimo: 90, xuanshang: 20 } };
test("lists what was missed yesterday, each kind from its level on", () => {
  expect(missingOf(answer, 120).missed.map(({ kind, count, exp }) => [kind.key, count, exp])).toEqual([["xiuxing", 1, 700], ["xueyuan", 1, 50], ["feimo", 1, 90]]);
  expect(missingOf(answer, 60).missed.map(({ kind }) => kind.key)).toEqual(["xueyuan", "feimo"]);
});
test("bounties come back as quests first, then as refreshes", () => {
  const all = missingOf(answer, 60);
  expect([bountyWork(all.bounties), leftOf(all.bounties), bountyExp(all.bounties, all.bounties.colour)]).toEqual(["quests", 2, 160]);
  const next = afterBuying(all, { type: 6, num: 10, refresh: 1, color: 5, exp: 30 });
  expect([bountyWork(next.bounties), leftOf(next.bounties), bountyExp(next.bounties, next.bounties.colour)]).toEqual(["refreshes", 3, 60]);
  expect(bountyWork(afterBuying(next, { type: 6, num: 10, refresh: 4, color: 0, exp: 30 }).bounties)).toBeUndefined();
});
test("the banner of any colour is counted and named like the green one", () => {
  const { bounties } = missingOf(answer, 60);
  expect([bountyExp(bounties, 4), bountyExp(bounties, 5)]).toEqual([400, 40]);
  expect(colourName(5)).toBe(colourName(1));
});
test("a kind that was bought goes away", () => {
  const rest = afterBuying(afterBuying(missingOf(answer, 60), { type: 2, num: 2, exp: 0 }), { type: 5, num: 1, exp: 0 });
  expect([rest.missed.length, isEmpty(rest)]).toEqual([0, false]);
});
