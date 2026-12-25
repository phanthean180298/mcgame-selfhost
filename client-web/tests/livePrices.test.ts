import { expect, test, vi } from "vitest";
import { LivePrices } from "../src/game/livePrices.ts";
import type { Good } from "../src/game/shop.ts";

const good = (id: number, amount: number): Good => [id, 0, 100 + id, [[-2, amount]], 0, 3, []];
const answer = { goods: { 1: [[-2, 9]], 2: [[-1, 40]] }, closed: [3] };

test("goods get the price of the server and closed ones go", async () => {
  const ask = vi.fn(async () => answer);
  const live = new LivePrices({ ask } as never);
  expect(await live.of([good(1, 5), good(2, 5), good(3, 5)])).toEqual([good(1, 9), [2, 0, 102, [[-1, 40]], 0, 3, []]]);
  await live.of([good(1, 5)]);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(live.shown(1)).toEqual([[-2, 9]]);
  live.forget();
  await live.of([good(1, 5)]);
  expect(ask).toHaveBeenCalledTimes(2);
});
test("an older server doesn't know the call: the packed prices stay and none is sent back", async () => {
  for (const answerOf of [async () => ({}), async () => { throw new Error("no such call"); }]) {
    const ask = vi.fn(answerOf);
    const live = new LivePrices({ ask } as never);
    expect(await live.of([good(1, 5)])).toEqual([good(1, 5)]);
    expect(live.shown(1)).toBeUndefined();
    await live.of([good(1, 5)]);
    expect(ask).toHaveBeenCalledTimes(1);
  }
});
test("what was heard long ago is asked again", async () => {
  let now = 0;
  const ask = vi.fn(async () => answer);
  const live = new LivePrices({ ask } as never, () => now);
  await live.of([good(1, 5)]);
  now = 61_000;
  await live.of([good(1, 5)]);
  expect(ask).toHaveBeenCalledTimes(2);
});
