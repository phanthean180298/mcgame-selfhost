import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { lookAt, reasonWords, rise, type Report } from "../src/game/autoRise.ts";
import type { Value } from "../src/net/channel.ts";

const part = (spent: number, reason = "", more: Record<string, Value> = {}): Value => ({ ok: true, spent, start: 1, level: 1 + spent / 10, tries: spent / 10, reason, words: "", news: {}, ...more });
function server(...answers: readonly (Value | Error)[]) {
  const [calls, sent, left]: [Value[][], string[], (Value | Error)[]] = [[], [], [...answers]];
  return {
    calls, sent,
    askPlain: async (...call: readonly Value[]): Promise<Value> => { calls.push([...call]); const next = left.shift()!; if (next instanceof Error) throw next; return next; },
    sendOnly: (call: string): void => { sent.push(call); },
  };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("asks part after part until the server gives a reason", async () => {
  const line = server(part(10), part(20), part(30, "budget"));
  const told: Report[] = [];
  const done = rise(line, { kind: "guard", target: 2 }, 35, 0, (one) => told.push(one), () => true);
  await vi.runAllTimersAsync();
  expect(await done).toMatchObject({ spent: 30, level: 4, reason: "budget" });
  expect(line.calls).toEqual([["autoRiseStart", "guard", 2, 0, 35, 0], ["autoRiseNext"], ["autoRiseNext"]]);
  expect(told).toHaveLength(3);
  expect(line.sent).toEqual([]);
});
test("a player who wants no more stops the run on the server", async () => {
  const line = server(part(10), part(10, "stopped"));
  const done = rise(line, { kind: "heart", target: 11, extra: 5 }, 100, 0, () => undefined, () => false);
  await vi.runAllTimersAsync();
  expect(reasonWords(await done)).toBe("Bạn đã dừng.");
  expect(line.calls.at(-1)).toEqual(["autoRiseStop"]);
});
test("a refusal and a lost answer end the run on both sides", async () => {
  const refused = server({ ok: false, words: "Số vàng nhập không hợp lệ." });
  await expect(rise(refused, { kind: "seal", target: 3 }, 0, 0, () => undefined, () => true)).rejects.toThrow("Số vàng nhập không hợp lệ.");
  const lost = server(part(10), new Error("late"));
  const done = expect(rise(lost, { kind: "seal", target: 3 }, 50, 0, () => undefined, () => true)).rejects.toThrow("late");
  await vi.runAllTimersAsync();
  await done;
  expect(lost.sent).toEqual(["autoRiseStop"]);
});
test("reads what stands before a run", async () => {
  expect(await lookAt(server({ ok: true, level: 3, most: 10, price: 50, purse: 900, words: "" }), { kind: "medal", target: 0 })).toEqual({ level: 3, most: 10, price: 50, purse: 900, refusal: "" });
  expect((await lookAt(server({ ok: false, words: "Không đủ bạc." }), { kind: "awaken", target: 0 })).refusal).toBe("Không đủ bạc.");
});
test("awakening keeps a won step even when the last try of the part was lost", async () => {
  const { learnStep } = await import("../src/game/awaken.ts");
  const learned: unknown[] = [];
  const session = { learnSouls: (news: unknown) => { learned.push(news); } } as unknown as Parameters<typeof learnStep>[0];
  learnStep(session, { success: false, awakenAdd: 2, awakenLevel: 7 });
  learnStep(session, {});
  expect(learned).toEqual([{ awakenAdd: 2, awakenLevel: 7 }]);
});
