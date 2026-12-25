import { expect, test } from "vitest";
import { bundlesOf, buyBundle, totalOf } from "../src/game/bundles.ts";
import type { Session } from "../src/game/session.ts";

const award = (itemId: string, original: number, discount: number, checkable: string) => ({ itemType: 29, quality: 0, original, discount, itemId, stackNum: 2, checkable, binded: 1 });
const [bundle] = bundlesOf({ 0: { id: "0", index: 0, buyNum: 1, limit: 5, currency: "gold", end: 9, award: { 0: award("6861", 100, 60, "true"), 1: award("408", 50, 1, "false"), 2: award("5351", 1, 1, "true") } } });

test("a part may be left out only where the server says so", () => {
  expect(bundle).toMatchObject({ name: "1", coin: "Vàng", bought: 1, most: 5 });
  expect(bundle!.parts.map(({ isFree }) => isFree)).toEqual([false, true, false]);
  expect([totalOf(bundle!, new Set()), totalOf(bundle!, new Set([1]))]).toEqual([{ before: 151, now: 62, less: 89 }, { before: 101, now: 61, less: 40 }]);
});
test("buying tells which parts are wanted", async () => {
  const asked: unknown[] = [];
  const session = { askNumber: async (...args: unknown[]) => { asked.push(args); return 2; } } as unknown as Session;
  expect(await buyBundle(session, bundle!, new Set())).toBe(2);
  await buyBundle(session, bundle!, new Set([1]));
  expect(asked).toEqual([["buySendCombine", "0", true, false, false], ["buySendCombine", "0", false, false, false]]);
});
