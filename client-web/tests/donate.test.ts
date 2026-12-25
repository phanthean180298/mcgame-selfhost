import { expect, test } from "vitest";
import { CLOSED, donateOf, Donates, leftOf, type DonateGood } from "../src/game/donate.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const good: DonateGood = { id: 4, equipment: false, template: 731, count: 1, bound: false, price: 20, limit: 3, bought: 1, endsAt: 0 };
const open = (coin: number): Value => ({ enabled: true, goldPerCoin: 10, donate: 100, coin, exchanged: 5, milestones: [], goods: [] });

test("is closed until the server opens it", () => {
  expect(donateOf(undefined)).toBe(CLOSED);
  expect(donateOf({ enabled: false, coin: 5 })).toBe(CLOSED);
  expect(donateOf(open(7)).coin).toBe(7);
});
test("counts what is left of a good", () => {
  expect(leftOf(good)).toBe(2);
  expect(leftOf({ ...good, limit: 0 })).toBe(99);
});
test("sends the same number again only after a lost answer", async () => {
  const requests: Value[] = [];
  const answers: (() => Promise<Value>)[] = [() => Promise.reject(new Error("lost")), () => Promise.resolve({ ok: true, message: "", state: open(4) }), () => Promise.resolve({ ok: true, message: "", state: open(1) })];
  const all = new Donates({ ask: (_: string, ...parts: Value[]) => { requests.push(parts.at(-1)!); return answers.shift()!(); } } as unknown as Session);
  await expect(all.exchange(3)).rejects.toThrow("lost");
  await all.exchange(3);
  await all.exchange(3);
  expect(requests[1]).toBe(requests[0]);
  expect(requests[2]).not.toBe(requests[1]);
  expect(all.state.coin).toBe(1);
});
test("tells a refusal and still learns the balance", async () => {
  const all = new Donates({ ask: () => Promise.resolve({ ok: false, message: "Không đủ coin", state: open(2) }) } as unknown as Session);
  await expect(all.exchange(3)).rejects.toThrow("Không đủ coin");
  expect(all.state.coin).toBe(2);
});
